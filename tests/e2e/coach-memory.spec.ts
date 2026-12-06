// Browser proof for "What the coach remembers" on Your data (D61): a pain report from an earlier
// chat is listed with its date and area, "Clear what the coach remembers" removes it from the
// page, and the chat message itself is kept.
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { Client } from "pg";
import { testDatabaseURL } from "../helpers/database-url";
import { signInFreshUser } from "./helpers/signed-in";

const ADDRESS_GROUP = 8;
const THREE_DAYS = "3 days";
// D62: the section covers pain, stated preferences and plan changes, so the empty line names all.
const NOTHING_REMEMBERED =
  "The coach remembers nothing from your chats or plans right now.";

test.describe("what the coach remembers", () => {
  let db: Client;
  let label: string;

  test.beforeEach(async () => {
    db = new Client({ connectionString: testDatabaseURL() });
    await db.connect();
    label = `memory-browser-${randomUUID()}`;
  });

  test.afterEach(async () => {
    await db.query('DELETE FROM "User" WHERE email LIKE $1', [`${label}%`]);
    await db.end();
  });

  const messageCount = async (email: string) =>
    Number(
      (
        await db.query<{ count: string }>(
          `SELECT count(*) FROM "Message" m
             JOIN "Conversation" c ON c.id = m."conversationId"
             JOIN "User" u ON u.id = c."userId"
            WHERE u.email LIKE $1`,
          [`${email}%`],
        )
      ).rows[0].count,
    );

  test("an earlier pain report is listed, and Clear removes it but keeps the chat", async ({
    page,
  }) => {
    await signInFreshUser(page, db, { label, lastAddressGroup: ADDRESS_GROUP });
    await db.query(
      `WITH c AS (
         INSERT INTO "Conversation" ("userId", "updatedAt")
         SELECT id, now() FROM "User" WHERE email LIKE $1 RETURNING id)
       INSERT INTO "Message" ("conversationId", role, content, "bodyRegion", "createdAt")
       SELECT id, 'USER'::"MessageRole", 'I felt a sharp pain in my knee on the last squat', 'quadriceps', now() - $2::interval
         FROM c`,
      [`${label}%`, THREE_DAYS],
    );

    await page.goto("/account/data");
    await expect(
      page.getByRole("heading", { name: "What the coach remembers" }),
    ).toBeVisible();
    const report = page
      .getByRole("listitem")
      .filter({ hasText: "Pain reported on" });
    await expect(report).toHaveCount(1);
    await expect(
      page.getByRole("heading", { name: "Pain and warning signs" }),
    ).toBeVisible();
    await expect(report).toContainText("(quadriceps)");
    // The line gives the date and the area, never the user's words.
    await expect(page.getByText("sharp pain in my knee")).toHaveCount(0);

    await page
      .getByRole("button", { name: "Clear what the coach remembers" })
      .click();

    await expect(page.getByText(NOTHING_REMEMBERED)).toBeVisible();
    await expect(report).toHaveCount(0);
    expect(await messageCount(label)).toBe(1);
  });

  test("a user with no earlier report is told the coach remembers none", async ({
    page,
  }) => {
    await signInFreshUser(page, db, { label, lastAddressGroup: ADDRESS_GROUP });
    await page.goto("/account/data");
    await expect(page.getByText(NOTHING_REMEMBERED)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Clear what the coach remembers" }),
    ).toHaveCount(0);
  });
});
