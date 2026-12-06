// Integration test for coach memory (#84, D61) against a real PostgreSQL: a pain report from an
// earlier conversation reaches the owner's next prompt as a dated line, never another user's,
// and nothing from before the owner cleared it. Invented data only.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { testDatabase } from "../helpers/database";
import { buildCoachSystemPrompt } from "@/lib/coach/chat";
import { coachContextFor } from "@/lib/coach/conversation";

const db = testDatabase();
const prefix = `coach-memory-${randomUUID()}`;
const NOW = new Date("2026-12-06T17:00:00Z");
const DAY_MS = 86_400_000;
const ago = (days: number) => new Date(NOW.getTime() - days * DAY_MS);
const OWNER_REPORT_DAYS_AGO = 4;
const OTHER_REPORT_DAYS_AGO = 2;
const DAYS_PER_WEEK = 3;
let ownerId = "";
let otherId = "";

async function athlete(label: string) {
  const user = await db.user.create({
    data: {
      name: `Coach memory ${label}`,
      email: `${prefix}-${label}@example.test`,
      emailVerified: true,
      weightUnit: "KG",
    },
  });
  await db.profile.create({
    data: {
      userId: user.id,
      goal: "MUSCLE",
      level: "INTERMEDIATE",
      daysPerWeek: DAYS_PER_WEEK,
      equipment: ["barbell"],
    },
  });
  return user.id;
}

async function earlierMessage(
  userId: string,
  content: string,
  daysAgo: number,
) {
  await db.conversation.create({
    data: {
      userId,
      messages: {
        create: [{ role: "USER", content, createdAt: ago(daysAgo) }],
      },
    },
  });
}

const promptFor = async (userId: string) => {
  const context = await coachContextFor(db, userId, NOW);
  if (!context) throw new Error("the user has a profile");
  return buildCoachSystemPrompt(context);
};

beforeAll(async () => {
  ownerId = await athlete("owner");
  otherId = await athlete("other");
  await earlierMessage(
    ownerId,
    "My left knee hurts when I squat",
    OWNER_REPORT_DAYS_AGO,
  );
  await earlierMessage(
    otherId,
    "sharp pain in my wrist on every press",
    OTHER_REPORT_DAYS_AGO,
  );
});

// Users go first: conversations, messages and profiles are deleted with them.
afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: prefix } } });
  await db.$disconnect();
});

describe("coach memory against PostgreSQL (D61)", () => {
  it("gives the owner's prompt the owner's earlier report only, without the words", async () => {
    const prompt = await promptFor(ownerId);
    expect(prompt).toContain("Pain reported on 2 Dec 2026.");
    expect(prompt).not.toContain("Pain reported on 4 Dec 2026.");
    expect(prompt).not.toContain("knee");
    expect(prompt).not.toContain("wrist");
  });

  it("reads nothing from before the owner cleared the memory", async () => {
    await db.user.update({
      where: { id: ownerId },
      data: { coachMemoryClearedAt: ago(1) },
    });
    const prompt = await promptFor(ownerId);
    expect(prompt).toContain("No pain reported in this period.");
    expect(prompt).not.toContain("Pain reported on");
  });
});
