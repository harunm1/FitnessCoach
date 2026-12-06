// Integration test for the load-progression guard (D59) against a real PostgreSQL: two users
// log the same lift, the other one far heavier. The owner's guard and prompt are built from the
// owner's sets only, so the other user's history can never make a jump look safe. Invented data.
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { testDatabase } from "../helpers/database";
import { coachReply } from "@/lib/coach/chat";
import { coachContextFor } from "@/lib/coach/conversation";
import type { ChatMessage } from "@/lib/coach/guardrails";
import type { CoachChatModel } from "@/lib/coach/providers";
import { toKg } from "@/lib/units/convert";

const db = testDatabase();
const prefix = `load-guard-${randomUUID()}`;
const NOW = new Date("2026-12-06T17:00:00Z");
const DAY_MS = 86_400_000;
const WEEK_AGO = 7;
const REPS = 5;
const DAYS_A_WEEK = 3;
const OWNER_LB = 225;
const OTHER_LB = 500;

const lift = `${prefix}-deadlift`;
const liftName = `${prefix} Deadlift`;
let ownerId = "";
let otherId = "";

async function lifter(label: string, pounds: number) {
  const user = await db.user.create({
    data: {
      name: `Load guard ${label}`,
      email: `${prefix}-${label}@example.test`,
      emailVerified: true,
      weightUnit: "LB",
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
  const day = new Date(NOW.getTime() - WEEK_AGO * DAY_MS);
  await db.workout.create({
    data: {
      userId: user.id,
      source: "live",
      startedAt: day,
      finishedAt: day,
      activeSince: null,
      sets: {
        create: [
          {
            exerciseId: lift,
            setNumber: 1,
            reps: REPS,
            weightKg: toKg(pounds, "LB"),
          },
        ],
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
      primaryMuscles: ["hamstrings"],
      secondaryMuscles: [],
      instructions: [],
      images: [],
      cues: [],
      commonMistakes: [],
    },
  });
  ownerId = await lifter("owner", OWNER_LB);
  otherId = await lifter("other", OTHER_LB);
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: prefix } } });
  await db.exercise.deleteMany({ where: { id: lift } });
  await db.$disconnect();
});

describe("load guard ownership against PostgreSQL (D59)", () => {
  it("reads the owner's working weights only, never the other user's heavier sets", async () => {
    const context = await coachContextFor(db, ownerId, NOW);
    expect(context?.weightUnit).toBe("LB");
    expect(context?.workingWeights).toEqual([
      expect.objectContaining({
        exerciseId: lift,
        weightKg: toKg(OWNER_LB, "LB"),
        reps: REPS,
      }),
    ]);
  });

  it("declines the owner's jump with the owner's numbers, even though another user lifts it", async () => {
    const context = await coachContextFor(db, ownerId, NOW);
    if (!context) throw new Error("the owner has a profile");
    const seen: ChatMessage[][] = [];
    const approves: CoachChatModel = async (messages) => {
      seen.push(messages);
      return "Go for it, 10 x 500 lb is fine.";
    };
    const turn = await coachReply(
      approves,
      context,
      [],
      `Can I do 10 x 500 lb on ${liftName}?`,
    );
    const prompt = seen[0]?.[0]?.content ?? "";

    expect(prompt).toContain("5 x 225 lb");
    expect(prompt).not.toContain("5 x 500 lb");
    expect(turn.source).toBe("GUARDRAIL");
    expect(turn.reply).toContain("5 x 225 lb");
    expect(turn.reply).toContain("10 x 215 lb");
  });

  it("gives the other user, who has lifted it, no verdict at all", async () => {
    const context = await coachContextFor(db, otherId, NOW);
    if (!context) throw new Error("the other user has a profile");
    const seen: ChatMessage[][] = [];
    const model: CoachChatModel = async (messages) => {
      seen.push(messages);
      return "Keep your back flat.";
    };
    await coachReply(model, context, [], `Can I do 5 x 500 lb on ${liftName}?`);
    expect(seen[0]?.[0]?.content ?? "").not.toContain("Load check");
  });
});
