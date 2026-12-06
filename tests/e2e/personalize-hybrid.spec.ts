// Browser tests of "Personalize with the coach" for a hybrid user (D54), against the test model
// stub (D40): the coach rewrites the strength days and the run day stays where it was; a
// running-only user gets the message that their week is built by rule and keeps their week.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import {
  RUNNING_MESSAGE,
  SAVED_MESSAGE,
} from "../../src/lib/coach/personalize";
import { testDatabaseURL } from "../helpers/database-url";
import { STUB_PLAN_NAME } from "../helpers/model-stub";
import {
  RUN_DAY_NAME,
  RUN_DISTANCE_KM,
  STARTER_PLAN_NAME,
  activeWeek,
  cleanUpCoachAthlete,
  seedCoachAthlete,
} from "./helpers/coach-athlete";

const STUB = "http://127.0.0.1:18028";

test.describe("personalize for a hybrid week", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async ({ page }) => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `hybrid-browser-${randomUUID()}`;
    await page.request.post(`${STUB}/mode?set=ok`);
  });

  test.afterEach(async () => {
    await cleanUpCoachAthlete(db, prefix);
    await db.end();
  });

  test("a gym-and-running week gets new strength days and keeps its run day", async ({
    page,
  }) => {
    const userId = await seedCoachAthlete(page, db, prefix, {
      trainingMode: "BOTH",
      week: ["STRENGTH", "RUN", "STRENGTH"],
    });
    expect((await activeWeek(db, userId)).map((day) => day.kind)).toEqual([
      "STRENGTH",
      "RUN",
      "STRENGTH",
    ]);

    await page.goto("/coach");
    await page
      .getByRole("button", { name: "Personalize with the coach", exact: true })
      .click();

    await expect(page.getByText(SAVED_MESSAGE)).toBeVisible();
    const week = await activeWeek(db, userId);
    // The strength days are the coach's (the stub names them Day 1 and Day 2); the run day is
    // the same easy 5 km run in the same place.
    expect(
      week.map(({ plan, source, kind, name }) => [plan, source, kind, name]),
    ).toEqual([
      [STUB_PLAN_NAME, "COACH", "STRENGTH", "Day 1"],
      [STUB_PLAN_NAME, "COACH", "RUN", RUN_DAY_NAME],
      [STUB_PLAN_NAME, "COACH", "STRENGTH", "Day 2"],
    ]);
    expect(week[1].type).toBe("EASY");
    expect(Number(week[1].distance)).toBe(RUN_DISTANCE_KM);
  });

  test("a running-only week gets the new message and stays as it was", async ({
    page,
  }) => {
    const userId = await seedCoachAthlete(page, db, prefix, {
      trainingMode: "RUNNING",
      week: ["RUN", "RUN", "RUN"],
    });

    await page.goto("/coach");
    await page
      .getByRole("button", { name: "Personalize with the coach", exact: true })
      .click();

    await expect(page.getByText(RUNNING_MESSAGE)).toBeVisible();
    const week = await activeWeek(db, userId);
    expect(week.map(({ plan, source, kind }) => [plan, source, kind])).toEqual([
      [STARTER_PLAN_NAME, "DEFAULT", "RUN"],
      [STARTER_PLAN_NAME, "DEFAULT", "RUN"],
      [STARTER_PLAN_NAME, "DEFAULT", "RUN"],
    ]);
  });
});
