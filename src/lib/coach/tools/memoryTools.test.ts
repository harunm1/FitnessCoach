// Coach memory, third part (#84, D62): stated preferences and plan changes, as lines the coach
// reads on every turn, from this user's rows only, and nothing from before a clear.
import { describe, expect, it, vi } from "vitest";
import { MEMORY_DAYS, memoryReadFrom } from "./memoryWindow";
import {
  MAX_PLAN_CHANGES,
  getPlanChanges,
  planChangesResult,
} from "./planChanges";
import {
  MAX_PREFERENCES,
  getStatedPreferences,
  statedPreferencesResult,
} from "./statedPreferences";

const NOW = new Date("2026-12-06T17:00:00Z");
const DAY_MS = 86_400_000;
const EXTRA = 2;
const FIRST_DAY = 10;
const COACH_DAYS = 4;
const TEMPLATE_DAYS = 3;
const said = (content: string, iso: string) => ({
  content,
  createdAt: new Date(iso),
});

const userDb = (clearedAt: Date | null) => ({
  user: {
    findUnique: vi.fn().mockResolvedValue({ coachMemoryClearedAt: clearedAt }),
  },
});

describe("memoryReadFrom (D61, D62)", () => {
  it("starts at the period's start, or at a later clear", async () => {
    const start = new Date(NOW.getTime() - MEMORY_DAYS * DAY_MS);
    expect(await memoryReadFrom(userDb(null) as never, "u", NOW)).toEqual(
      start,
    );
    const cleared = new Date("2026-12-01T00:00:00Z");
    expect(await memoryReadFrom(userDb(cleared) as never, "u", NOW)).toEqual(
      cleared,
    );
  });
});

describe("statedPreferencesResult (D62)", () => {
  it("lists what the user said, newest statement per label winning, without their words", () => {
    const result = statedPreferencesResult(
      [
        said("I hate burpees, please no more", "2026-12-04T15:00:00Z"),
        said("I love squats but I hate lunges", "2026-11-20T15:00:00Z"),
        said("I like burpees actually", "2026-11-10T15:00:00Z"),
        said("How many sets of rows?", "2026-12-05T15:00:00Z"),
      ],
      NOW,
    );
    expect(result.name).toBe("getStatedPreferences");
    expect(result.period).toBe(
      `last ${MEMORY_DAYS} days (7 Oct 2026 to 6 Dec 2026)`,
    );
    expect(result.lines).toEqual([
      "Said they dislike burpees on 4 Dec 2026.",
      // Within one message the later statement counts as the newer.
      "Said they dislike lunges on 20 Nov 2026.",
      "Said they like squats on 20 Nov 2026.",
      "Respect these when suggesting exercises, and say so when a suggestion goes against one.",
    ]);
    expect(result.lines.join(" ")).not.toContain("please");
  });

  it("lets the later statement in one message win (verifier, #273)", () => {
    const result = statedPreferencesResult(
      [
        said(
          "I like running. Actually I hate running.",
          "2026-12-04T15:00:00Z",
        ),
      ],
      NOW,
    );
    expect(result.lines[0]).toBe("Said they dislike running on 4 Dec 2026.");
  });

  it("keeps the newest preferences only", () => {
    const labels = ["squats", "lunges", "rows", "curls", "planks", "burpees"];
    const messages = labels.flatMap((label, i) => [
      said(`I like ${label}`, `2026-11-${FIRST_DAY + i}T15:00:00Z`),
      said(`I hate ${label}`, `2026-10-${FIRST_DAY + i}T15:00:00Z`),
    ]);
    const more = ["deadlifts", "cardio", "machines"].map((label, i) =>
      said(`I like ${label}`, `2026-11-0${1 + i}T15:00:00Z`),
    );
    const result = statedPreferencesResult([...messages, ...more], NOW);
    expect(result.lines).toHaveLength(MAX_PREFERENCES + 1);
    expect(result.lines[0]).toBe("Said they like burpees on 15 Nov 2026.");
  });

  it("says so when nothing was stated", () => {
    expect(
      statedPreferencesResult([said("hi", "2026-12-01T15:00:00Z")], NOW).lines,
    ).toEqual(["No preferences stated in this period."]);
  });
});

describe("getStatedPreferences (D62)", () => {
  it("reads only this user's own messages since the clear", async () => {
    const cleared = new Date("2026-12-02T00:00:00Z");
    const db = {
      ...userDb(cleared),
      message: { findMany: vi.fn().mockResolvedValue([]) },
    };
    await getStatedPreferences(db as never, "user-a", NOW);
    const { where } = db.message.findMany.mock.calls[0][0];
    expect(where).toEqual({
      role: "USER",
      conversation: { userId: "user-a" },
      createdAt: { gte: cleared },
    });
  });
});

describe("planChangesResult (D62)", () => {
  it("lists plan changes newest first, by source and training days, never the plan's name", () => {
    const result = planChangesResult(
      [
        {
          createdAt: new Date("2026-11-20T15:00:00Z"),
          source: "TEMPLATE",
          trainingDays: TEMPLATE_DAYS,
        },
        {
          createdAt: new Date("2026-12-03T15:00:00Z"),
          source: "COACH",
          trainingDays: COACH_DAYS,
        },
      ],
      NOW,
    );
    expect(result.name).toBe("getPlanChanges");
    expect(result.lines).toEqual([
      "3 Dec 2026: new plan from the coach, 4 training days a week.",
      "20 Nov 2026: new plan from a program template, 3 training days a week.",
    ]);
  });

  it("keeps the newest changes only, and says so when there are none", () => {
    const plans = Array.from({ length: MAX_PLAN_CHANGES + EXTRA }, (_, i) => ({
      createdAt: new Date(`2026-11-${FIRST_DAY + i}T15:00:00Z`),
      source: "DEFAULT" as const,
      trainingDays: TEMPLATE_DAYS,
    }));
    const lines = planChangesResult(plans, NOW).lines;
    expect(lines).toHaveLength(MAX_PLAN_CHANGES);
    expect(lines[0]).toBe(
      "16 Nov 2026: new plan, rule-based, 3 training days a week.",
    );
    expect(planChangesResult([], NOW).lines).toEqual([
      "No plan changes in this period.",
    ]);
  });
});

describe("getPlanChanges (D62)", () => {
  it("reads only this user's plans since the clear and counts training days", async () => {
    const db = {
      ...userDb(null),
      plan: {
        findMany: vi.fn().mockResolvedValue([
          {
            createdAt: new Date("2026-12-03T15:00:00Z"),
            source: "COACH",
            _count: { days: COACH_DAYS },
          },
        ]),
      },
    };
    const result = await getPlanChanges(db as never, "user-a", NOW);
    const args = db.plan.findMany.mock.calls[0][0];
    expect(args.where.userId).toBe("user-a");
    expect(args.select._count).toEqual({
      select: { days: { where: { kind: { not: "REST" } } } },
    });
    expect(result.lines[0]).toBe(
      "3 Dec 2026: new plan from the coach, 4 training days a week.",
    );
  });
});
