import { describe, expect, it, vi } from "vitest";
import { buildHybridWeek, type HybridProfile } from "./hybridWeek";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { saveCoachWeek, saveWeek, weekToPlanData } from "./saveWeek";
import type { CategorisedExercise } from "./verify";

const library: CategorisedExercise[] = [
  "quadriceps",
  "chest",
  "middle back",
  "shoulders",
  "triceps",
  "hamstrings",
  "glutes",
  "abdominals",
  "lats",
  "biceps",
].map((m) => ({
  id: m.replace(" ", "_"),
  category: "strength",
  equipment: "body only",
  primaryMuscles: [m],
  secondaryMuscles: [],
}));

const profile: HybridProfile = {
  daysPerWeek: 5,
  goal: "GENERAL_FITNESS",
  trainingMode: "BOTH",
  equipment: [],
  avoidMuscles: [],
  activityLevel: "ACTIVE",
  lastWeekKm: 20,
  easyPaceSecPerKm: 360,
};

type DayInput = {
  dayIndex: number;
  kind: string;
  exercises?: { create: { order: number }[] };
  run?: { create: { type: string; distanceKm: number } };
};

describe("weekToPlanData", () => {
  const week = buildHybridWeek(profile, library);
  const data = weekToPlanData("user-1", week, "DEFAULT");
  const days = (data.days as { create: DayInput[] }).create;

  it("makes one active plan for the user with every day in order", () => {
    expect(data).toMatchObject({
      userId: "user-1",
      name: week.name,
      source: "DEFAULT",
      active: true,
    });
    expect(days.map((d) => d.dayIndex)).toEqual([0, 1, 2, 3, 4]);
  });

  it("gives strength days ordered exercises and run days one run", () => {
    expect(days.map((d) => d.kind)).toEqual([
      "STRENGTH",
      "RUN",
      "STRENGTH",
      "RUN",
      "STRENGTH",
    ]);
    for (const d of days) {
      if (d.kind === "RUN") {
        expect(d.exercises).toBeUndefined();
        expect(d.run?.create.distanceKm).toBeGreaterThan(0);
      } else {
        expect(d.run).toBeUndefined();
        expect(d.exercises?.create.map((e) => e.order)).toEqual(
          d.exercises?.create.map((_, i) => i),
        );
      }
    }
    expect(days.at(-2)?.run?.create.type).toBe("LONG");
  });

  it("includes the exact substitutionReason when a strength exercise has one", () => {
    const reason = "avoids shoulder loading";
    const reasonWeek = structuredClone(week);
    const strength = reasonWeek.days.find((day) => day.kind === "STRENGTH");
    if (!strength || !strength.exercises?.[0]) {
      throw new Error("Expected a strength exercise fixture");
    }
    strength.exercises[0].substitutionReason = reason;

    const reasonData = weekToPlanData("user-1", reasonWeek, "DEFAULT");
    const reasonDays = (reasonData.days as { create: DayInput[] }).create;
    const reasonStrength = reasonDays.find((day) => day.kind === "STRENGTH");

    expect(reasonStrength?.exercises?.create[0]).toMatchObject({
      substitutionReason: reason,
    });
  });
});

describe("saveWeek", () => {
  // Under READ COMMITTED two concurrent saves could each deactivate the old plan and
  // both insert an active one; locking the user's row first makes them run in turn.
  function fakePrisma(failCreate = false) {
    const calls: string[] = [];
    const tx = {
      $queryRaw: vi.fn(async (sql: TemplateStringsArray) => {
        calls.push(`lock:${sql.join("?").replace(/\s+/g, " ").trim()}`);
        return [];
      }),
      plan: {
        updateMany: vi.fn(async () => {
          calls.push("deactivate");
          return { count: 1 };
        }),
        create: vi.fn(async () => {
          calls.push("create");
          if (failCreate) throw new Error("insert failed");
          return { id: 7 };
        }),
      },
    };
    const prisma = {
      $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma: prisma as unknown as PrismaClient, calls, tx };
  }

  it("locks the user row, then deactivates, then creates, in one transaction", async () => {
    const { prisma, calls, tx } = fakePrisma();
    const week = buildHybridWeek(profile, library);
    await expect(saveWeek(prisma, "u1", week, "DEFAULT")).resolves.toEqual({
      planId: 7,
    });
    expect(calls).toEqual([
      'lock:SELECT id FROM "User" WHERE id = ? FOR UPDATE',
      "deactivate",
      "create",
    ]);
    // Only this user's row is locked and only this user's plans are touched.
    expect(tx.$queryRaw.mock.calls[0].slice(1)).toEqual(["u1"]);
    expect(tx.plan.updateMany).toHaveBeenCalledWith({
      where: { userId: "u1", active: true },
      data: { active: false },
    });
    expect(tx.plan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ userId: "u1", active: true }),
      }),
    );
  });

  it("propagates an insert failure out of the transaction", async () => {
    const { prisma } = fakePrisma(true);
    const week = buildHybridWeek(profile, library);
    await expect(saveWeek(prisma, "u1", week, "DEFAULT")).rejects.toThrow(
      "insert failed",
    );
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });
});

describe("saveWeek when Postgres aborts it", () => {
  // A quiz save that already holds the old plan's row lock and then needs the User
  // row deadlocks with saveWeek; Postgres may abort saveWeek, which Prisma reports as
  // P2034. These mocks only count transactions; the real re-run against PostgreSQL is
  // in tests/integration/schema-constraints.test.ts.
  const ABORTED = "P2034";
  const UNIQUE_VIOLATION = "P2002";
  const SAVED_PLAN_ID = 9;
  const CALLS_WITH_ONE_RETRY = 2;

  function knownError(code: string) {
    return new Prisma.PrismaClientKnownRequestError("aborted", {
      code,
      clientVersion: Prisma.prismaVersion.client,
    });
  }

  function prismaFailing(...failures: Error[]) {
    const remaining = [...failures];
    const $transaction = vi.fn(async () => {
      const failure = remaining.shift();
      if (failure) throw failure;
      return { id: SAVED_PLAN_ID };
    });
    return { $transaction } as unknown as PrismaClient;
  }

  const week = buildHybridWeek(profile, library);

  it("retries once, logs the retry and saves the plan after an abort", async () => {
    const prisma = prismaFailing(knownError(ABORTED));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(saveWeek(prisma, "u1", week, "COACH")).resolves.toEqual({
      planId: SAVED_PLAN_ID,
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(CALLS_WITH_ONE_RETRY);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it("throws the abort when the retry is aborted too", async () => {
    const prisma = prismaFailing(knownError(ABORTED), knownError(ABORTED));

    await expect(saveWeek(prisma, "u1", week, "COACH")).rejects.toMatchObject({
      code: ABORTED,
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(CALLS_WITH_ONE_RETRY);
  });

  it("does not retry a unique violation", async () => {
    const prisma = prismaFailing(knownError(UNIQUE_VIOLATION));

    await expect(saveWeek(prisma, "u1", week, "COACH")).rejects.toMatchObject({
      code: UNIQUE_VIOLATION,
    });

    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });

  it("runs beforeSave in the retry too, inside the new transaction", async () => {
    // Each attempt runs its callback against a fresh stand-in transaction; the first
    // is aborted at the deactivate step, after beforeSave has run.
    const beforeSave = vi.fn(async () => {});
    let attempt = 0;
    const $transaction = vi.fn(
      async (run: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        attempt += 1;
        const aborted = attempt === 1;
        const tx = {
          $queryRaw: vi.fn(async () => []),
          plan: {
            updateMany: vi.fn(async () => {
              if (aborted) throw knownError(ABORTED);
              return { count: 0 };
            }),
            create: vi.fn(async () => ({ id: SAVED_PLAN_ID })),
          },
        } as unknown as Prisma.TransactionClient;
        return run(tx);
      },
    );
    const prisma = { $transaction } as unknown as PrismaClient;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    await expect(
      saveWeek(prisma, "u1", week, "COACH", beforeSave),
    ).resolves.toEqual({ planId: SAVED_PLAN_ID });

    expect(beforeSave).toHaveBeenCalledTimes(CALLS_WITH_ONE_RETRY);
    warn.mockRestore();
  });
});

describe("saveCoachWeek and the deload schedule (D50)", () => {
  const PREVIOUS_START = new Date("2026-11-02T17:00:00Z");
  const PREVIOUS_CREATED = new Date("2026-11-20T17:00:00Z");
  const EIGHT_WEEKS = 8;
  const SIX_WEEKS = 6;
  const SKIPPED_WEEK = 6;
  const FOUR_WEEKS = 4;
  const PLAN_ID = 9;

  function fakeCoachPrisma(previous: unknown) {
    const calls: string[] = [];
    const tx = {
      $queryRaw: vi.fn(async () => {
        calls.push("lock");
        return [];
      }),
      plan: {
        findFirst: vi.fn(async () => {
          calls.push("read old plan");
          return previous;
        }),
        updateMany: vi.fn(async () => {
          calls.push("deactivate");
          return { count: 1 };
        }),
        create: vi.fn(async () => {
          calls.push("create");
          return { id: PLAN_ID };
        }),
      },
    };
    const prisma = {
      $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    return { prisma: prisma as unknown as PrismaClient, calls, tx };
  }

  const coachWeek = (deloadEveryWeeks?: number) => ({
    name: "Coach week",
    deloadEveryWeeks,
    days: buildHybridWeek({ ...profile, trainingMode: "GYM" }, library).days,
  });

  it("reads the old active plan after the lock and before deactivating it", async () => {
    const { prisma, calls, tx } = fakeCoachPrisma(null);
    await saveCoachWeek(prisma, "u1", coachWeek());
    expect(calls).toEqual(["lock", "read old plan", "deactivate", "create"]);
    expect(tx.plan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "u1", active: true } }),
    );
  });

  it("carries the old plan's start, cadence and skipped week to the coach plan", async () => {
    const { prisma, tx } = fakeCoachPrisma({
      createdAt: PREVIOUS_CREATED,
      deloadFrom: PREVIOUS_START,
      deloadEveryWeeks: EIGHT_WEEKS,
      deloadSkippedWeek: SKIPPED_WEEK,
    });
    await saveCoachWeek(prisma, "u1", coachWeek());
    expect(tx.plan.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          source: "COACH",
          deloadFrom: PREVIOUS_START,
          deloadEveryWeeks: EIGHT_WEEKS,
          deloadSkippedWeek: SKIPPED_WEEK,
        }),
      }),
    );
  });

  it("takes a sooner cadence from the coach but never a later one", async () => {
    const old = {
      createdAt: PREVIOUS_CREATED,
      deloadFrom: null,
      deloadEveryWeeks: null,
      deloadSkippedWeek: null,
    };
    const sooner = fakeCoachPrisma(old);
    await saveCoachWeek(sooner.prisma, "u1", coachWeek(FOUR_WEEKS));
    expect(sooner.tx.plan.create.mock.calls[0]).toEqual([
      expect.objectContaining({
        data: expect.objectContaining({
          deloadFrom: PREVIOUS_CREATED,
          deloadEveryWeeks: FOUR_WEEKS,
        }),
      }),
    ]);
    const later = fakeCoachPrisma(old);
    await saveCoachWeek(later.prisma, "u1", coachWeek(EIGHT_WEEKS));
    expect(later.tx.plan.create.mock.calls[0]).toEqual([
      expect.objectContaining({
        data: expect.objectContaining({ deloadEveryWeeks: SIX_WEEKS }),
      }),
    ]);
  });

  it("starts a fresh count when the user had no plan", async () => {
    const { prisma, tx } = fakeCoachPrisma(null);
    await saveCoachWeek(prisma, "u1", coachWeek());
    const [[{ data }]] = tx.plan.create.mock.calls as unknown as [
      [{ data: Record<string, unknown> }],
    ];
    expect(data.deloadFrom).toBeUndefined();
  });
});
