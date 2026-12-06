// Browser proof for the plate and warm-up helper (D53): a barbell exercise card has a collapsed
// "Plates and warm-up" section that reads the weight in the next set's box, in the unit the
// user sees (pounds for a new account, kilograms once the account is switched).
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import {
  cleanUp,
  signedInAthleteWithWorkout,
  type SessionAthlete,
} from "./helpers/session-athlete";

const SET_ONE = 1;

test.describe("plates and warm-up", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `plates-browser-${randomUUID()}`;
  });

  test.afterEach(async () => {
    await cleanUp(db, prefix);
    await db.end();
  });

  // The shared athlete's exercise is "body only"; this makes it a barbell lift and reloads.
  async function makeBarbell(page: Page, athlete: SessionAthlete) {
    await db.query(
      `UPDATE "Exercise" SET equipment = 'barbell' WHERE name = $1`,
      [athlete.exerciseName],
    );
    await page.reload();
  }

  const openHelper = (page: Page) =>
    page.getByText("Plates and warm-up", { exact: true }).click();

  test("a barbell lift shows the pound plates and warm-up sets for the typed weight", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix);
    await makeBarbell(page, athlete);
    await openHelper(page);
    await expect(
      page.getByText("Type a weight in the next set to see the plates."),
    ).toBeVisible();

    await page
      .getByLabel(`Weight (lb) for set ${SET_ONE}`, { exact: true })
      .fill("225");

    await expect(page.getByText("Each side: 45 + 45 lb")).toBeVisible();
    await expect(page.getByText("On a 45 lb bar.")).toBeVisible();
    // Scoped to the helper's own section: the page has other list items.
    await expect(
      page
        .locator("details", { hasText: "Plates and warm-up" })
        .getByRole("listitem"),
    ).toHaveText(["45 lb × 5", "90 lb × 5", "135 lb × 3", "180 lb × 2"]);
  });

  test("a kilogram account sees kilogram plates on a 20 kg bar", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix);
    await db.query('UPDATE "User" SET "weightUnit" = \'KG\' WHERE id = $1', [
      athlete.userId,
    ]);
    await makeBarbell(page, athlete);
    await openHelper(page);

    await page
      .getByLabel(`Weight (kg) for set ${SET_ONE}`, { exact: true })
      .fill("100");

    await expect(page.getByText("Each side: 25 + 15 kg")).toBeVisible();
    await expect(page.getByText("On a 20 kg bar.")).toBeVisible();
  });

  test("a weight under the bar is said plainly, and a lift that is not a barbell has no helper", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix);
    // Not a barbell yet: no section at all.
    await expect(page.getByText("Plates and warm-up")).toHaveCount(0);

    await makeBarbell(page, athlete);
    await openHelper(page);
    await page
      .getByLabel(`Weight (lb) for set ${SET_ONE}`, { exact: true })
      .fill("20");
    await expect(page.getByText("That is under the 45 lb bar.")).toBeVisible();
  });
});
