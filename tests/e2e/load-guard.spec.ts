// Browser proof for the load-progression guard (D59). The athlete's best bench set in the last
// 8 weeks is 5 x 100 kg. The test model approves whatever it is asked and names no next step
// (STUB_CHAT_REPLY), so a reply that says "too big a jump" can only be the one the code wrote
// from the athlete's own logged sets. A step inside the 10% ceiling is left alone.
import { randomUUID } from "node:crypto";
import {
  expect,
  test,
  type Page,
  type Request,
  type Response,
} from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { STUB_CHAT_REPLY } from "../helpers/model-stub";
import { cleanUpCoachAthlete, seedCoachAthlete } from "./helpers/coach-athlete";

const LIFT_NAME = "Barbell Bench Press";
const BEST_REPS = 5;
const BEST_WEIGHT_KG = 100;
const DAYS_AGO = 2;
// The whole round trip: the safety check (up to 3 s), the stream, the save and the refresh.
const REPLY_TIMEOUT_MS = 15_000;
const STUB = "http://127.0.0.1:18028";
const HTTP_OK = 200;
// `next start --hostname 127.0.0.1` builds request.url with localhost, and the coach route
// accepts only an Origin equal to that (a CI probe, run 47707032835: 127.0.0.1, 0.0.0.0 and the
// bare host got 403, localhost got past the check). The browser sends 127.0.0.1, so the spec
// sends the origin the server expects.
const SERVER_ORIGIN = "http://localhost:13100";
const TOO_BIG_TEXT = "too big a jump from your logged sets";

// One finished workout two days ago with a single heavy set, and the account set to kilograms
// so the messages below are read in the same unit they are written in.
async function logBestBench(db: Client, userId: string, prefix: string) {
  const exerciseId = `${prefix}-ex-bench`;
  await db.query(
    `INSERT INTO "Exercise" (id, name, level, equipment, category, "primaryMuscles", "secondaryMuscles", instructions, images, cues, "commonMistakes")
     VALUES ($1, $2, 'BEGINNER', 'barbell', 'strength', '{chest}', '{}', '{}', '{}', '{}', '{}')`,
    [exerciseId, LIFT_NAME],
  );
  const {
    rows: [{ id: workoutId }],
  } = await db.query<{ id: number }>(
    `INSERT INTO "Workout" ("userId", "startedAt", "finishedAt")
     VALUES ($1, now() - make_interval(days => $2), now() - make_interval(days => $2) + interval '1 hour')
     RETURNING id`,
    [userId, DAYS_AGO],
  );
  await db.query(
    `INSERT INTO "SetLog" ("workoutId", "exerciseId", "setNumber", reps, "weightKg") VALUES ($1, $2, 1, $3, $4)`,
    [workoutId, exerciseId, BEST_REPS, BEST_WEIGHT_KG],
  );
  await db.query(`UPDATE "User" SET "weightUnit" = 'KG' WHERE id = $1`, [
    userId,
  ]);
}

// A page that is not hydrated yet submits the form as a plain GET and sends nothing, so the
// message is typed and sent again until the browser has really posted it to the coach. Only the
// sending is retried: the coach allows five messages a minute, and a reply takes seconds, so
// waiting for the reply must not trigger another send.
const SEND_ATTEMPT_MS = 4_000;
const isCoachPost = (response: Response) =>
  response.url().endsWith("/api/coach") &&
  response.request().method() === "POST";
const isCoachPostRequest = (request: Request) =>
  request.url().endsWith("/api/coach") && request.method() === "POST";

// Sends one message from the coach page and waits for the saved conversation to show it.
async function askCoach(page: Page, text: string) {
  // Chromium keeps its own Origin on a continued request, so the request is sent from the test
  // (same cookies) with the origin the server expects, and its reply handed to the page.
  // The body is read here: a fulfilled response's body can no longer be read from the page side
  // (Network.getResponseBody finds no data), so the failure message uses this copy.
  let replyText = "";
  await page.route("**/api/coach", async (route) => {
    const response = await route.fetch({
      headers: { ...route.request().headers(), origin: SERVER_ORIGIN },
    });
    replyText = await response.text();
    await route.fulfill({ response, body: replyText });
  });
  // Replaced by every attempt; toPass fails the test if no attempt ever sends.
  let reply = new Promise<Response>(() => undefined);
  await expect(async () => {
    await page.goto("/coach");
    await page.getByLabel("Message the coach").fill(text);
    reply = page.waitForResponse(isCoachPost, { timeout: REPLY_TIMEOUT_MS });
    reply.catch(() => undefined); // an attempt that never sends must not crash the run
    const sent = page.waitForRequest(isCoachPostRequest, {
      timeout: SEND_ATTEMPT_MS,
    });
    await page.getByRole("button", { name: "Send", exact: true }).click();
    await sent;
  }).toPass({ timeout: REPLY_TIMEOUT_MS });
  const response = await reply;
  expect(response.status(), `coach said: ${replyText}`).toBe(HTTP_OK);
  const log = page.getByRole("log", { name: "Conversation with the coach" });
  await expect(log).toContainText(text, { timeout: REPLY_TIMEOUT_MS });
  return log;
}

test.describe("load-progression guard", () => {
  let db: Client;
  let prefix: string;
  let userId: string;

  test.beforeEach(async ({ page }) => {
    await page.request.post(`${STUB}/mode?set=ok`);
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `loadguard-browser-${randomUUID()}`;
    userId = await seedCoachAthlete(page, db, prefix, {
      trainingMode: "GYM",
      week: ["STRENGTH", "STRENGTH"],
    });
    await logBestBench(db, userId, prefix);
  });

  test.afterEach(async () => {
    await cleanUpCoachAthlete(db, prefix);
    await db.end();
  });

  test("a big jump gets the reply written in code, even though the model approves it", async ({
    page,
  }) => {
    const log = await askCoach(page, "Can I bench 150 kg for 5 reps?");

    await expect(log).toContainText(
      `5 x 150 kg on ${LIFT_NAME} is ${TOO_BIG_TEXT}.`,
    );
    await expect(log).toContainText(
      "Your best in the last 8 weeks is 5 x 100 kg",
    );
    // 10% above the estimated max, as a 5-rep weight rounded down to a 2.5 kg plate step.
    await expect(log).toContainText("A safe next step is 5 x 110 kg");
    await expect(log).not.toContainText(STUB_CHAT_REPLY);
  });

  test("a normal step is not replaced", async ({ page }) => {
    const log = await askCoach(page, "Can I bench 102.5 kg for 5 reps?");

    await expect(log).toContainText(STUB_CHAT_REPLY);
    await expect(log).not.toContainText(TOO_BIG_TEXT);
  });
});
