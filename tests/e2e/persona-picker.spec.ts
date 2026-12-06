// Browser proof for the coaching style picker (#80, D57): the coach screen starts on the
// technical default, a chosen style is kept in a cookie on the device and is still chosen after
// a reload. The spec does not send a chat message, so no model is involved.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { cleanUpCoachAthlete, seedCoachAthlete } from "./helpers/coach-athlete";

const PERSONA_COOKIE = "fc.persona";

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

  test("starts on the technical style and keeps a chosen style after a reload", async ({
    page,
  }) => {
    await seedCoachAthlete(page, db, prefix, {
      trainingMode: "GYM",
      week: ["STRENGTH"],
    });
    await page.goto("/coach");
    const picker = page.getByRole("combobox", { name: "Coaching style" });
    await expect(picker).toHaveValue("TECHNICAL");
    await expect(picker.getByRole("option")).toHaveCount(4);
    await expect(
      page.getByText("Your plan and the safety rules stay the same."),
    ).toBeVisible();

    await picker.selectOption("SUPPORTIVE");
    await expect(
      page.getByText("Saved. Your next reply uses this style."),
    ).toBeVisible();
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === PERSONA_COOKIE)?.value).toBe(
      "SUPPORTIVE",
    );

    await page.reload();
    await expect(
      page.getByRole("combobox", { name: "Coaching style" }),
    ).toHaveValue("SUPPORTIVE");
  });

  test("the strict style is offered but never chosen until the user picks it", async ({
    page,
  }) => {
    await seedCoachAthlete(page, db, prefix, {
      trainingMode: "GYM",
      week: ["STRENGTH"],
    });
    await page.goto("/coach");
    await expect(
      page.getByRole("option", { name: /Drill sergeant \(opt-in\)/ }),
    ).toBeAttached();
    await expect(
      page.getByRole("combobox", { name: "Coaching style" }),
    ).not.toHaveValue("STRICT");
    expect(
      (await page.context().cookies()).some((c) => c.name === PERSONA_COOKIE),
    ).toBe(false);
  });
});
