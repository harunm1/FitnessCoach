// Browser proof for the coach on the workout page (D66): an exercise has an "Ask the coach"
// that opens the exercise chat in place, and the top "Ask the coach" opens a sheet on the same
// page instead of leaving for /coach. No question is sent, so no model is involved.
import { randomUUID } from "node:crypto";
import { expect, test, type Locator } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { cleanUp, signedInAthleteWithWorkout } from "./helpers/session-athlete";

const RETRY_STEP_MS = 1000;

// A click that lands before the page is interactive does nothing, so click again only while
// the button has not taken effect.
async function clickUntilExpanded(button: Locator) {
  await expect(async () => {
    if ((await button.getAttribute("aria-expanded")) !== "true")
      await button.click();
    await expect(button).toHaveAttribute("aria-expanded", "true", {
      timeout: RETRY_STEP_MS,
    });
  }).toPass();
}

test.describe("coach on the workout page", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `workout-coach-${randomUUID()}`;
  });

  test.afterEach(async () => {
    await cleanUp(db, prefix);
    await db.end();
  });

  test("an exercise opens the coach chat in place and the workout stays open", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix);
    const workoutUrl = page.url();
    await clickUntilExpanded(
      page.getByRole("button", {
        name: `Ask the coach about ${athlete.exerciseName}`,
      }),
    );

    await expect(
      page.getByRole("region", { name: "Ask the coach about chest" }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "How did that set feel?" }),
    ).toBeVisible();
    expect(page.url()).toBe(workoutUrl);
  });

  test("the top Ask the coach opens a sheet on the same page, with a way to the full coach", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix);
    const workoutUrl = page.url();
    const top = page.getByRole("button", {
      name: "Ask the coach",
      exact: true,
    });
    await expect(async () => {
      if (!(await page.getByRole("dialog").isVisible())) await top.click();
      await expect(page.getByRole("dialog")).toBeVisible({
        timeout: RETRY_STEP_MS,
      });
    }).toPass();

    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("button", { name: athlete.exerciseName }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      dialog.getByRole("region", { name: "Ask the coach about chest" }),
    ).toBeVisible();
    await expect(
      dialog.getByRole("link", { name: "Open the full coach" }),
    ).toHaveAttribute("href", "/coach");
    expect(page.url()).toBe(workoutUrl);
  });
});
