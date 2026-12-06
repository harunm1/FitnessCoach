// Browser proof for the body-map follow-up (#60, D58): in Explore by muscle an exercise's coach
// panel asks four tap-only questions. A pain answer gets the fixed stop reply without any model
// call, so the spec needs no model stub.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { cleanUp, signedInAthleteWithWorkout } from "./helpers/session-athlete";

const QUESTION_COUNT = 4;
const RETRY_STEP_MS = 1000;
const PAIN_STOP_START = "Stop that exercise for today.";

test.describe("body-map follow-up questions", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `bodymap-browser-${randomUUID()}`;
  });

  test.afterEach(async () => {
    await cleanUp(db, prefix);
    await db.end();
  });

  // A signed-in user with coach access and a plan but no open workout, so /session shows the
  // landing with Explore by muscle. Opens the first chest exercise's coach panel.
  async function openChestExercisePanel(page: Page) {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix, {
      withWorkout: false,
    });
    // PRO alone counts only with active billing, so a running trial grants coach access.
    await db.query(
      `UPDATE "User" SET tier = 'PRO', "trialEndsAt" = now() + interval '7 days' WHERE id = $1`,
      [athlete.userId],
    );
    await page.goto("/session");
    // A click that lands before the page is interactive does nothing, so each step clicks
    // again only while its button has not taken effect.
    const chest = page.getByRole("button", { name: "Chest", exact: true });
    await expect(async () => {
      if ((await chest.getAttribute("aria-pressed")) !== "true")
        await chest.click();
      await expect(chest).toHaveAttribute("aria-pressed", "true", {
        timeout: RETRY_STEP_MS,
      });
    }).toPass();
    const exercise = page.locator("#coach-panel li button").first();
    await expect(async () => {
      if ((await exercise.getAttribute("aria-expanded")) !== "true")
        await exercise.click();
      await expect(exercise).toHaveAttribute("aria-expanded", "true", {
        timeout: RETRY_STEP_MS,
      });
    }).toPass();
    await expect(
      page.getByRole("region", { name: "How did that set feel?" }),
    ).toBeVisible();
  }

  test("asks the four questions one at a time, with swap and start over", async ({
    page,
  }) => {
    await openChestExercisePanel(page);
    const flow = page.getByRole("region", { name: "How did that set feel?" });

    await expect(flow.getByText("Where did you feel it?")).toBeVisible();
    await expect(flow.getByText(`(1 of ${QUESTION_COUNT})`)).toBeVisible();
    await expect(
      flow.getByRole("button", { name: "Swap this exercise" }),
    ).toBeVisible();
    await expect(flow.getByRole("button", { name: "Start over" })).toHaveCount(
      0,
    );

    await flow.getByRole("button", { name: "The muscle it works" }).click();
    await expect(flow.getByText("At which point in the rep?")).toBeVisible();
    await expect(flow.getByText(`(2 of ${QUESTION_COUNT})`)).toBeVisible();

    await flow.getByRole("button", { name: "Start over" }).click();
    await expect(flow.getByText("Where did you feel it?")).toBeVisible();
    // The typed question box stays available below the buttons.
    await expect(
      page.getByPlaceholder(
        "Ask the coach about technique, cues, or alternatives…",
      ),
    ).toBeVisible();
  });

  test("a pain answer gets the fixed stop reply", async ({ page }) => {
    await openChestExercisePanel(page);
    const flow = page.getByRole("region", { name: "How did that set feel?" });

    await flow.getByRole("button", { name: "The muscle it works" }).click();
    await flow.getByRole("button", { name: "Middle", exact: true }).click();
    await flow.getByRole("button", { name: "Usual", exact: true }).click();
    await flow.getByRole("button", { name: "Sharp or pinching pain" }).click();

    await expect(
      page.getByRole("list", { name: "Coach conversation" }),
    ).toContainText(PAIN_STOP_START);
  });
});
