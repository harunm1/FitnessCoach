// Browser proof for the coaching style picker (D57): the default is the calm technical style, a
// choice is saved as a cookie on this device and is still chosen after a reload, and the strict
// style is never the default.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { PERSONA_COOKIE, PERSONA_LABELS } from "../../src/lib/coach/persona";
import { testDatabaseURL } from "../helpers/database-url";
import { cleanUpCoachAthlete, seedCoachAthlete } from "./helpers/coach-athlete";

const picker = (page: Page) =>
  page.getByRole("combobox", { name: "Coaching style" });

const savedPersona = async (page: Page) =>
  (await page.context().cookies()).find((c) => c.name === PERSONA_COOKIE)
    ?.value;

test.describe("coaching style picker", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `persona-browser-${randomUUID()}`;
  });

  test.afterEach(async () => {
    await cleanUpCoachAthlete(db, prefix);
    await db.end();
  });

  test("the default is technical, and a chosen style is saved and kept after a reload", async ({
    page,
  }) => {
    await seedCoachAthlete(page, db, prefix, {
      trainingMode: "GYM",
      week: ["STRENGTH", "STRENGTH"],
    });
    await page.goto("/coach");
    await expect(picker(page)).toHaveValue("TECHNICAL");
    expect(await savedPersona(page)).toBeUndefined();

    await picker(page).selectOption("SUPPORTIVE");

    await expect(
      page.getByText("Saved. Your next reply uses this style."),
    ).toBeVisible();
    expect(await savedPersona(page)).toBe("SUPPORTIVE");

    await page.reload();
    await expect(picker(page)).toHaveValue("SUPPORTIVE");
  });

  test("the drill sergeant style is offered but only when chosen", async ({
    page,
  }) => {
    await seedCoachAthlete(page, db, prefix, {
      trainingMode: "GYM",
      week: ["STRENGTH", "STRENGTH"],
    });
    await page.goto("/coach");
    await expect(picker(page)).not.toHaveValue("STRICT");
    await expect(
      picker(page).getByRole("option", {
        name: PERSONA_LABELS.STRICT,
        exact: true,
      }),
    ).toHaveCount(1);

    await picker(page).selectOption("STRICT");
    await expect(
      page.getByText("Saved. Your next reply uses this style."),
    ).toBeVisible();
    expect(await savedPersona(page)).toBe("STRICT");
  });
});
