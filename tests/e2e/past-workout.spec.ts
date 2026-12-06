// Browser proof for "Log a past workout" (D49): from History, a strength workout is entered for
// a day that has gone by, without Start or Finish, and then appears in the History list.
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { signInFreshUser } from "./helpers/signed-in";

const ADDRESS_GROUP = 7;
// A fixed Saturday long gone, so the labels below do not depend on today's date.
const PAST_DAY = "2026-03-14";

// The Strength and Run links above the form.
const typeLink = (page: Page, name: string) =>
  page
    .getByRole("navigation", { name: "Workout type" })
    .getByRole("link", { name, exact: true });

test.describe("log a past workout", () => {
  let db: Client;
  let label: string;
  let exerciseName: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    label = `past-browser-${randomUUID()}`;
    exerciseName = `${label} squat`;
    await db.query(
      `INSERT INTO "Exercise" (id, name, level, equipment, category, "primaryMuscles", "secondaryMuscles", instructions, images, cues, "commonMistakes")
       VALUES ($1, $2, 'BEGINNER', 'barbell', 'strength', '{quadriceps}', '{}', '{}', '{}', '{}', '{}')`,
      [`${label}-squat`, exerciseName],
    );
  });

  test.afterEach(async () => {
    await db.query('DELETE FROM "User" WHERE email LIKE $1', [`${label}%`]);
    await db.query('DELETE FROM "Exercise" WHERE id LIKE $1', [`${label}%`]);
    await db.end();
  });

  test("a strength workout for a past day is saved and listed in History", async ({
    page,
  }) => {
    await signInFreshUser(page, db, {
      label,
      lastAddressGroup: ADDRESS_GROUP,
    });
    await page.goto("/history");
    await expect(page.getByText("No finished workouts yet.")).toBeVisible();

    await page
      .getByRole("link", { name: "Log a past workout", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Log a past workout" }),
    ).toBeVisible();
    await expect(typeLink(page, "Strength")).toHaveAttribute(
      "aria-current",
      "page",
    );

    await page.getByLabel("Day", { exact: true }).fill(PAST_DAY);
    await page
      .getByRole("combobox", { name: "Exercise 1" })
      .selectOption({ label: exerciseName });
    await page.getByLabel("Exercise 1, set 1 reps").fill("5");
    await page.getByLabel("Exercise 1, set 1 weight (lb)").fill("135");
    await page
      .getByRole("button", { name: "Add set to Exercise 1", exact: true })
      .click();
    await page.getByLabel("Exercise 1, set 2 reps").fill("5");
    await page.getByLabel("Exercise 1, set 2 weight (lb)").fill("145");
    await page.getByRole("button", { name: "Save workout" }).click();

    await expect(
      page.getByText(
        "Saved your workout for Mar 14, 2026: 1 exercise, 2 sets.",
      ),
    ).toBeVisible();

    await page.getByRole("link", { name: "See it in History" }).click();
    await expect(page).toHaveURL((url) => url.pathname === "/history");
    const row = page.getByRole("link", { name: "Saturday, March 14, 2026" });
    await expect(row).toBeVisible();
    await expect(row).toContainText("2 sets");

    await row.click();
    await expect(page.getByText(exerciseName).first()).toBeVisible();
  });

  test("the Run tab swaps the form for the run form", async ({ page }) => {
    await signInFreshUser(page, db, {
      label,
      lastAddressGroup: ADDRESS_GROUP,
    });
    await page.goto("/history/log");
    await expect(
      page.getByRole("button", { name: "Save workout" }),
    ).toBeVisible();

    await typeLink(page, "Run").click();
    await expect(page).toHaveURL((url) => url.search === "?type=run");
    await expect(typeLink(page, "Run")).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByRole("button", { name: "Save workout" }),
    ).toHaveCount(0);
  });
});
