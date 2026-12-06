// Browser proof for the how-to video link (#173, D55): each exercise on the workout page has a
// "How-to videos" link to a YouTube search built in code from the library name. The spec reads
// the link and does not click it, so no test depends on YouTube being reachable.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { cleanUp, signedInAthleteWithWorkout } from "./helpers/session-athlete";

const SEARCH_BASE = "https://www.youtube.com/results?search_query=";
const TWO_EXERCISES = 2;

function searchUrlFor(exerciseName: string) {
  return `${SEARCH_BASE}${encodeURIComponent(`${exerciseName} exercise form`)}`;
}

test.describe("how-to video link", () => {
  let db: Client;
  let prefix: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    prefix = `video-browser-${randomUUID()}`;
  });

  test.afterEach(async () => {
    await cleanUp(db, prefix);
    await db.end();
  });

  test("an exercise has a How-to videos link to a YouTube search for its name", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix);
    const link = page.getByRole("link", {
      name: `How-to videos for ${athlete.exerciseName}: YouTube search, opens in a new tab`,
    });

    await expect(link).toBeVisible();
    await expect(link).toHaveText("How-to videos");
    await expect(link).toHaveAttribute(
      "href",
      searchUrlFor(athlete.exerciseName),
    );
    // Opens in a new tab and keeps the app out of the opened page's reach.
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });

  test("each exercise on the day has its own link, with its own search", async ({
    page,
  }) => {
    const athlete = await signedInAthleteWithWorkout(page, db, prefix, {
      exerciseCount: TWO_EXERCISES,
    });
    const links = page.getByRole("link", { name: /^How-to videos for / });

    await expect(links).toHaveCount(TWO_EXERCISES);
    await expect(
      page.getByRole("link", {
        name: `How-to videos for ${athlete.exerciseName}: YouTube search, opens in a new tab`,
      }),
    ).toHaveAttribute("href", searchUrlFor(athlete.exerciseName));
    await expect(
      page.getByRole("link", {
        name: `How-to videos for ${athlete.exerciseName} 1: YouTube search, opens in a new tab`,
      }),
    ).toHaveAttribute("href", searchUrlFor(`${athlete.exerciseName} 1`));
  });
});
