// Browser proof for the readiness check (D56): the choice made beside Start lowers the session
// the workout page shows, says so in a note, and is stored on the workout. "Feeling fine" (the
// default) leaves the plan as it was.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { cleanUp, signedInAthleteWithWorkout } from "./helpers/session-athlete";

const PLANNED_SETS = 3;
const HEADER_ROWS = 1;
const FOUR_EXERCISES = 4;

test.describe("readiness check", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `ready-browser-${randomUUID()}`;
  });

  test.afterEach(async () => {
    await cleanUp(db, prefix);
    await db.end();
  });

  // Starts the next workout from the landing, with the readiness radio chosen first.
  async function startWith(page: Page, choice: string | null) {
    if (choice) await page.getByRole("radio", { name: choice }).check();
    await page.getByRole("button", { name: "Start workout" }).click();
    // An open workout has its own page, /session/<id>; the landing is plain /session.
    await expect(page).toHaveURL((url) => url.pathname.startsWith("/session/"));
  }

  const storedReadiness = async (userId: string) =>
    (
      await db.query<{ readiness: string | null }>(
        'SELECT readiness FROM "Workout" WHERE "userId" = $1',
        [userId],
      )
    ).rows.map((row) => row.readiness);

  test("the landing offers feeling fine, tired, sore and short on time", async ({
    page,
  }) => {
    await signedInAthleteWithWorkout(page, db, prefix, { withWorkout: false });
    await Promise.all(
      ["Feeling fine", "Tired", "Sore", "Short on time"].map((label) =>
        expect(page.getByRole("radio", { name: label })).toBeVisible(),
      ),
    );
    await expect(
      page.getByRole("radio", { name: "Feeling fine" }),
    ).toBeChecked();
  });

  test("Tired takes one set off an exercise with three, says so, and is stored", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix, {
      withWorkout: false,
    });
    await startWith(page, "Tired");

    await expect(page.getByText("Lowered for a tired day")).toBeVisible();
    await expect(page.getByRole("row")).toHaveCount(
      PLANNED_SETS - 1 + HEADER_ROWS,
    );
    expect(await storedReadiness(athlete.userId)).toEqual(["TIRED"]);
  });

  test("Short on time keeps the first half of the exercises with all their sets", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix, {
      withWorkout: false,
      exerciseCount: FOUR_EXERCISES,
    });
    await startWith(page, "Short on time");

    await expect(
      page.getByText("Shortened for a day with little time"),
    ).toBeVisible();
    const heading = (name: string) =>
      page.getByRole("heading", { name, exact: true });
    await Promise.all(
      [`${prefix} press`, `${prefix} press 1`].map((name) =>
        expect(heading(name)).toBeVisible(),
      ),
    );
    await Promise.all(
      [`${prefix} press 2`, `${prefix} press 3`].map((name) =>
        expect(heading(name)).toHaveCount(0),
      ),
    );
    expect(await storedReadiness(athlete.userId)).toEqual(["SHORT_ON_TIME"]);
  });

  test("Feeling fine leaves the plan as it was, with no note", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix, {
      withWorkout: false,
    });
    await startWith(page, null);

    await expect(page.getByRole("row")).toHaveCount(PLANNED_SETS + HEADER_ROWS);
    await expect(page.getByText("Lowered for")).toHaveCount(0);
    await expect(page.getByText("Shortened for")).toHaveCount(0);
    expect(await storedReadiness(athlete.userId)).toEqual([null]);
  });
});
