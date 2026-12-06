// Browser proof for the body-map follow-up (D58): after a muscle and an exercise are picked,
// the exercise coach asks four questions, one at a time, answered by tapping. A pain answer
// gets the fixed stop reply with no model call (the test model is switched off to prove it).
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { cleanUpCoachAthlete, seedCoachAthlete } from "./helpers/coach-athlete";

const STUB = "http://127.0.0.1:18028";

const tap = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true }).click();

// Seeds a coach-access athlete, opens the landing and picks Chest, which opens an exercise
// and its coach panel with the first question.
async function openFollowUp(page: Page, db: Client, prefix: string) {
  await seedCoachAthlete(page, db, prefix, {
    trainingMode: "GYM",
    week: ["STRENGTH", "STRENGTH"],
  });
  await page.goto("/session");
  await tap(page, "Chest");
  await expect(page.getByText("Where did you feel it?")).toBeVisible();
}

test.describe("body-map follow-up", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `followup-browser-${randomUUID()}`;
  });

  test.afterEach(async ({ page }) => {
    await page.request.post(`${STUB}/mode?set=ok`);
    await cleanUpCoachAthlete(db, prefix);
    await db.end();
  });

  test("four questions come one at a time, and Start over goes back to the first", async ({
    page,
  }) => {
    await openFollowUp(page, db, prefix);
    await expect(page.getByText("(1 of 4)")).toBeVisible();

    await tap(page, "The muscle it works");
    await expect(page.getByText("At which point in the rep?")).toBeVisible();
    await expect(page.getByText("(2 of 4)")).toBeVisible();

    await tap(page, "Bottom");
    await expect(
      page.getByText("The weight, against your usual?"),
    ).toBeVisible();

    await tap(page, "Usual");
    await expect(page.getByText("How did it feel?")).toBeVisible();
    await expect(page.getByText("(4 of 4)")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sharp or pinching pain" }),
    ).toBeVisible();

    await tap(page, "Start over");
    await expect(page.getByText("Where did you feel it?")).toBeVisible();
    await expect(page.getByText("(1 of 4)")).toBeVisible();
  });

  test("a pain answer gets the stop reply with the model switched off, then asks again", async ({
    page,
  }) => {
    await page.request.post(`${STUB}/mode?set=down`);
    await openFollowUp(page, db, prefix);

    await tap(page, "A joint");
    await tap(page, "Bottom");
    await tap(page, "Usual");
    await tap(page, "Sharp or pinching pain");

    await expect(
      page
        .getByRole("list", { name: "Coach conversation" })
        .getByText("Stop that exercise for today."),
    ).toBeVisible();
    await expect(page.getByText("Where did you feel it?")).toBeVisible();
  });
});
