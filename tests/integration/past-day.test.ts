// Integration test for coach memory by date (D60, #84) against a real PostgreSQL: two users train
// on the same day; the owner's question about that day reaches the model with the owner's sets
// only. Invented data only.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { testDatabase } from "../helpers/database";
import { coachReply } from "@/lib/coach/chat";
import { coachContextFor } from "@/lib/coach/conversation";
import type { ChatMessage } from "@/lib/coach/guardrails";
import type { CoachChatModel } from "@/lib/coach/providers";

const db = testDatabase();
const prefix = `past-day-${randomUUID()}`;
const NOW = new Date("2026-12-06T17:00:00Z");
// Noon in Toronto on 24 Oct 2026.
const SAME_DAY = new Date("2026-10-24T16:00:00Z");
const REPS = 5;
const DAYS_A_WEEK = 3;
const OWNER_KG = 82.5;
const OTHER_KG = 197.5;

const lift = `${prefix}-bench`;
const liftName = `${prefix} Bench`;
let ownerId = "";

async function trainee(label: string, weightKg: number) {
  const user = await db.user.create({
    data: {
      name: `Past day ${label}`,
      email: `${prefix}-${label}@example.test`,
      emailVerified: true,
      weightUnit: "KG",
    },
  });
  await db.profile.create({
    data: {
      userId: user.id,
      goal: "STRENGTH",
      level: "INTERMEDIATE",
      daysPerWeek: DAYS_A_WEEK,
      equipment: ["barbell"],
    },
  });
  await db.workout.create({
    data: {
      userId: user.id,
      source: "live",
      startedAt: SAME_DAY,
      finishedAt: SAME_DAY,
      activeSince: null,
      sets: {
        create: [{ exerciseId: lift, setNumber: 1, reps: REPS, weightKg }],
      },
    },
  });
  return user.id;
}

beforeAll(async () => {
  await db.exercise.create({
    data: {
      id: lift,
      name: liftName,
      level: "INTERMEDIATE",
      category: "strength",
      equipment: "barbell",
      primaryMuscles: ["chest"],
      secondaryMuscles: [],
      instructions: [],
      images: [],
      cues: [],
      commonMistakes: [],
    },
  });
  ownerId = await trainee("owner", OWNER_KG);
  await trainee("other", OTHER_KG);
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: prefix } } });
  await db.exercise.deleteMany({ where: { id: lift } });
  await db.$disconnect();
});

describe("coach memory by date against PostgreSQL (D60)", () => {
  it("answers about 24 Oct from the owner's sets only", async () => {
    const context = await coachContextFor(db, ownerId, NOW);
    if (!context) throw new Error("the owner has a profile");
    const seen: ChatMessage[][] = [];
    const model: CoachChatModel = async (messages) => {
      seen.push(messages);
      return "That day you benched 5 x 82.5 kg.";
    };
    await coachReply(model, context, [], "What did I do on 24 Oct?");
    const prompt = seen[0]?.[0]?.content ?? "";

    expect(prompt).toContain("Workout on 24 Oct 2026");
    expect(prompt).toContain(`- ${liftName}: 5 x 82.5 kg.`);
    expect(prompt).not.toContain("197.5");
  });
});
