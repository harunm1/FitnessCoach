import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUser, redirect, loadOpenWorkout, loadWorkingWeightsFor } =
  vi.hoisted(() => ({
    requireUser: vi.fn(),
    redirect: vi.fn((to: string) => {
      throw new Error(`redirect:${to}`);
    }),
    loadOpenWorkout: vi.fn(),
    loadWorkingWeightsFor: vi.fn(),
  }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/workout/loadOpenWorkout", () => ({ loadOpenWorkout }));
vi.mock("@/lib/trainingProfile/load", () => ({ loadWorkingWeightsFor }));
vi.mock("@/lib/units/prefs", () => ({
  loadUnitPrefs: vi
    .fn()
    .mockResolvedValue({ weightUnit: "KG", distanceUnit: "KM" }),
}));
vi.mock("@/lib/photos/avatar", () => ({
  loadAvatarUrl: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/components/nav/AppNav", () => ({ AppNav: () => <nav>nav</nav> }));
vi.mock("@/components/auth/account-theme", () => ({
  AccountTheme: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/session/SessionSync", () => ({ default: () => null }));
vi.mock("@/lib/workout/previousSets", () => ({
  loadPreviousSets: vi.fn().mockResolvedValue(new Map()),
}));
vi.mock("@/components/session/CheckInPanel", () => ({
  default: () => <p>How do you feel today?</p>,
}));
vi.mock("@/components/session/ExerciseCard", () => ({
  default: ({
    exerciseName,
    plannedSets,
  }: {
    exerciseName: string;
    plannedSets: number;
  }) => (
    <p>
      log {exerciseName} in {plannedSets} sets
    </p>
  ),
}));
vi.mock("@/components/session/ExerciseCoachInline", () => ({
  default: ({ exerciseId, muscle }: { exerciseId: string; muscle: string }) => (
    <p>coach inline {`${exerciseId}/${muscle}`}</p>
  ),
}));
vi.mock("@/components/session/WorkoutCoachSheet", () => ({
  default: ({ exercises }: { exercises: { id: string; muscle: string }[] }) => (
    <p>coach sheet {exercises.map((e) => `${e.id}/${e.muscle}`).join(",")}</p>
  ),
}));
vi.mock("@/components/session/WorkoutBar", () => ({
  default: () => (
    <div role="region" aria-label="Workout controls">
      bar
    </div>
  ),
}));
vi.mock("@/app/session/deloadActions", () => ({ skipDeloadWeek: vi.fn() }));
import WorkoutPage from "./page";

// A plan started on Monday 2 November 2026: a workout started on 7 December is in its
// week 6, a deload week at the default cadence (D50); 26 November is week 4.
const PLAN_START = new Date("2026-11-02T17:00:00Z");
const IN_DELOAD_WEEK = new Date("2026-12-07T17:00:00Z");
const WEEK_AFTER = new Date("2026-12-14T17:00:00Z");

const workout = {
  id: 42,
  startedAt: new Date("2026-11-26T14:00:00Z"),
  activeBankedSeconds: 0,
  activeSince: new Date("2026-11-26T14:00:00Z"),
  plan: {
    name: "Starter plan",
    createdAt: PLAN_START,
    deloadFrom: null,
    deloadEveryWeeks: null,
    deloadSkippedWeek: null,
  },
  planDay: {
    name: "Push day",
    dayIndex: 0,
    weekdays: [],
    exercises: [
      {
        id: 1,
        exerciseId: "bench",
        sets: 3,
        reps: 8,
        restSeconds: 90,
        substitutionReason: null,
        exercise: {
          name: "Bench press",
          equipment: "barbell",
          primaryMuscles: ["chest"],
          secondaryMuscles: [],
          cues: [],
          commonMistakes: [],
        },
      },
    ],
  },
  sets: [],
};
const render = async (id: string) =>
  renderToStaticMarkup(await WorkoutPage({ params: Promise.resolve({ id }) }));

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ id: "owner", name: "Sam" });
  loadWorkingWeightsFor.mockResolvedValue(new Map());
});

describe("/session/[id]", () => {
  it("shows only that workout: its exercises and the fixed bar, no body map or run box", async () => {
    loadOpenWorkout.mockResolvedValue(workout);
    const html = await render("42");
    expect(loadOpenWorkout).toHaveBeenCalledWith(
      expect.anything(),
      "owner",
      42,
    );
    expect(html).toContain("Push day");
    expect(html).toContain("log Bench press");
    expect(html).toContain("Workout controls");
    expect(html).not.toContain("Explore by muscle");
    expect(html).not.toContain("Running distance");
  });

  describe("the coach without leaving the workout (D66)", () => {
    const withMuscles = (primary: string[], secondary: string[] = []) => ({
      ...workout,
      planDay: {
        ...workout.planDay,
        exercises: [
          {
            ...workout.planDay.exercises[0],
            exercise: {
              ...workout.planDay.exercises[0].exercise,
              primaryMuscles: primary,
              secondaryMuscles: secondary,
            },
          },
        ],
      },
    });

    it("puts an Ask the coach under each exercise that has a body-map muscle, and one sheet at the top", async () => {
      loadOpenWorkout.mockResolvedValue(workout);
      const html = await render("42");
      expect(html).toContain("coach inline bench/chest");
      expect(html).toContain("coach sheet bench/chest");
      expect(html).not.toContain('href="/coach"');
    });

    it("falls back to the secondary muscle for the chat", async () => {
      loadOpenWorkout.mockResolvedValue(withMuscles(["neck"], ["lats"]));
      const html = await render("42");
      expect(html).toContain("coach inline bench/lats");
    });

    it("keeps the plain link to the coach when no exercise has a body-map muscle", async () => {
      loadOpenWorkout.mockResolvedValue(withMuscles(["neck"]));
      const html = await render("42");
      expect(html).not.toContain("coach inline");
      expect(html).not.toContain("coach sheet");
      expect(html).toContain('href="/coach"');
    });
  });

  it("links each exercise to its how-to video search (#173, D55)", async () => {
    loadOpenWorkout.mockResolvedValue(workout);
    const html = await render("42");
    expect(html).toContain("How-to videos");
    expect(html).toContain("youtube.com/results?search_query=Bench%20press");
  });

  it("offers Discard workout for the open workout (D47)", async () => {
    loadOpenWorkout.mockResolvedValue(workout);
    expect(await render("42")).toContain("Discard workout");
  });

  it.each([["a missing, finished or foreign workout", "42", null]])(
    "sends %s back to /session with one answer",
    async (_name, id, found) => {
      loadOpenWorkout.mockResolvedValue(found);
      await expect(render(id)).rejects.toThrow("redirect:/session");
    },
  );

  it("never queries for an address that is not a whole number", async () => {
    await expect(render("abc")).rejects.toThrow("redirect:/session");
    expect(loadOpenWorkout).not.toHaveBeenCalled();
  });
});

describe("/session/[id] in a deload week (D50)", () => {
  it("labels the week and plans half the sets for a workout started in it", async () => {
    loadOpenWorkout.mockResolvedValue({
      ...workout,
      startedAt: IN_DELOAD_WEEK,
    });
    const html = await render("42");
    expect(html).toContain("Deload week");
    expect(html).toContain("2 × 8");
    expect(html).toContain("log Bench press in 2 sets");
  });

  it("offers the skip only while the deload week is still the current week", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      loadOpenWorkout.mockResolvedValue({
        ...workout,
        startedAt: IN_DELOAD_WEEK,
      });
      vi.setSystemTime(IN_DELOAD_WEEK);
      expect(await render("42")).toContain("Skip this deload");
      // Reopened a week later: the workout keeps its lighter sets, but a skip
      // would record nothing, so the button is not offered.
      vi.setSystemTime(WEEK_AFTER);
      const html = await render("42");
      expect(html).toContain("Deload week");
      expect(html).not.toContain("Skip this deload");
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps the plan's sets for a workout started in an ordinary week", async () => {
    loadOpenWorkout.mockResolvedValue(workout);
    const html = await render("42");
    expect(html).not.toContain("Deload week");
    expect(html).toContain("log Bench press in 3 sets");
  });

  describe("readiness check made at Start (D56)", () => {
    const slot = (id: number, name: string) => ({
      ...workout.planDay.exercises[0],
      id,
      exerciseId: name,
      exercise: { ...workout.planDay.exercises[0].exercise, name },
    });
    const withDay = (readiness: string | null, count = 4) => ({
      ...workout,
      readiness,
      planDay: {
        ...workout.planDay,
        exercises: Array.from({ length: count }, (_, i) =>
          slot(i + 1, `Lift ${i + 1}`),
        ),
      },
    });

    it("tired: one set fewer and a note that says so", async () => {
      loadOpenWorkout.mockResolvedValue(withDay("TIRED"));
      const html = await render("42");
      expect(html).toContain("log Lift 1 in 2 sets");
      expect(html).toContain("Lowered for a tired day");
    });

    it("sore: the same sets, with the note", async () => {
      loadOpenWorkout.mockResolvedValue(withDay("SORE"));
      const html = await render("42");
      expect(html).toContain("log Lift 1 in 3 sets");
      expect(html).toContain("Lowered for a sore day");
    });

    it("short on time: the first half of the exercises, all their sets", async () => {
      loadOpenWorkout.mockResolvedValue(withDay("SHORT_ON_TIME"));
      const html = await render("42");
      expect(html).toContain("log Lift 2 in 3 sets");
      expect(html).not.toContain("Lift 3");
      expect(html).toContain("Shortened for a day with little time");
    });

    it("no choice, or a value the app never writes, changes nothing", async () => {
      for (const value of [null, "FINE"]) {
        loadOpenWorkout.mockResolvedValue(withDay(value));
        const html = await render("42");
        expect(html).toContain("log Lift 4 in 3 sets");
        expect(html).not.toContain('role="note"');
      }
    });

    it("applies after a deload week: three sets halve to two, then tired keeps two", async () => {
      loadOpenWorkout.mockResolvedValue({
        ...withDay("TIRED"),
        startedAt: IN_DELOAD_WEEK,
      });
      expect(await render("42")).toContain("log Lift 1 in 2 sets");
    });
  });
});
