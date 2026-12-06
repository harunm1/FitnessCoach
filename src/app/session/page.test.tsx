import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requireUser, redirect, prisma } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  prisma: {
    plan: { findFirst: vi.fn() },
    exercise: { findMany: vi.fn() },
    workout: { findFirst: vi.fn(), count: vi.fn() },
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/lib/photos/avatar", () => ({
  loadAvatarUrl: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/components/nav/AppNav", () => ({ AppNav: () => <nav>nav</nav> }));
vi.mock("@/components/auth/account-theme", () => ({
  AccountTheme: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
vi.mock("@/components/BodyMap", () => ({
  default: () => <h2>Explore by muscle</h2>,
}));
vi.mock("./actions", () => ({ startOrResumeWorkout: vi.fn() }));
vi.mock("./deloadActions", () => ({ skipDeloadWeek: vi.fn() }));
vi.mock("@/lib/units/prefs", () => ({
  loadUnitPrefs: vi.fn().mockResolvedValue({
    weightUnit: "kg",
    distanceUnit: "km",
  }),
}));
import SessionPage from "./page";

// A plan started on Monday 2 November 2026: 7 December is in its week 6, its first
// deload week at the default cadence (D50); 14 December is an ordinary week.
const PLAN_START = new Date("2026-11-02T17:00:00Z");
const IN_DELOAD_WEEK = new Date("2026-12-07T17:00:00Z");
const IN_ORDINARY_WEEK = new Date("2026-12-14T17:00:00Z");
const RUN_KM = 8;
const SKIPPED_WEEK = 6;
const RUN_DAY_ID = 10;

const plan = {
  id: 5,
  name: "Starter plan",
  createdAt: PLAN_START,
  deloadFrom: null,
  deloadEveryWeeks: null,
  deloadSkippedWeek: null,
  days: [
    {
      id: 9,
      dayIndex: 0,
      name: "Push day",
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
          },
        },
      ],
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ id: "owner", name: "Sam" });
  prisma.plan.findFirst.mockResolvedValue(plan);
  prisma.exercise.findMany.mockResolvedValue([]);
  prisma.workout.count.mockResolvedValue(0);
});

describe("/session (landing)", () => {
  it("reopens a workout that is open at its own address", async () => {
    prisma.workout.findFirst.mockResolvedValue({ id: 42 });
    await expect(SessionPage()).rejects.toThrow("redirect:/session/42");
  });

  it("only redirects to a workout whose page can open (a plan day still exists)", async () => {
    prisma.workout.findFirst.mockResolvedValue(null);
    renderToStaticMarkup(await SessionPage());
    const open = prisma.workout.findFirst.mock.calls
      .map(([args]) => args.where)
      .find((where) => where.finishedAt === null);
    expect(open.planDay).toEqual({ isNot: null });
  });

  it("with none open: Start, the muscle explorer and a Log a run link; no Finish", async () => {
    prisma.workout.findFirst.mockResolvedValue(null);
    const html = renderToStaticMarkup(await SessionPage());
    expect(html).toContain("Push day");
    expect(html).toContain("Bench press");
    expect(html).toContain("Start workout");
    expect(html).toContain("Explore by muscle");
    expect(html).toContain('href="/progress#run-log"');
    expect(html).toContain("Log a run");
    expect(html).not.toContain("Finish workout");
    expect(html).not.toContain("Running distance");
  });

  it("offers the readiness choice inside the Start form on a strength day (D56)", async () => {
    prisma.workout.findFirst.mockResolvedValue(null);
    const html = renderToStaticMarkup(await SessionPage());
    expect(html).toContain("How are you feeling today?");
    expect(html).toContain('value="SHORT_ON_TIME"');
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
    expect(form).toContain('name="readiness"');
    expect(form).toContain("Start workout");
  });

  it("puts the readiness choice above the button row, with Start and Log a run side by side", async () => {
    prisma.workout.findFirst.mockResolvedValue(null);
    const html = renderToStaticMarkup(await SessionPage());
    const picker = html.indexOf("How are you feeling today?");
    const start = html.indexOf("Start workout");
    const log = html.indexOf("Log a run");
    expect(picker).toBeGreaterThan(-1);
    expect(picker).toBeLessThan(start);
    expect(start).toBeLessThan(log);
    // The picker ends before the row starts: the row is not wrapped around the picker.
    const rowStart = html.indexOf(
      '<div class="flex flex-wrap items-center gap-4">',
    );
    expect(html.indexOf("</fieldset>")).toBeLessThan(rowStart);
    expect(rowStart).toBeLessThan(start);
    // Nothing from the picker sits between the two buttons, so they share one row.
    const between = html.slice(start, log);
    expect(between).not.toContain("<fieldset");
    expect(between).not.toContain('name="readiness"');
    // The row is inside the form, so the picked value still submits with Start.
    const form = html.slice(html.indexOf("<form"), html.indexOf("</form>"));
    expect(form).toContain("Log a run");
  });

  it("shows Log a run as an outlined button as tall as Start workout", async () => {
    prisma.workout.findFirst.mockResolvedValue(null);
    const html = renderToStaticMarkup(await SessionPage());
    const link = html.slice(
      html.lastIndexOf("<a", html.indexOf("Log a run")),
      html.indexOf("Log a run"),
    );
    const startButton = html.slice(
      html.lastIndexOf("<button", html.indexOf("Start workout")),
      html.indexOf("Start workout"),
    );
    expect(link).toContain('href="/progress#run-log"');
    expect(link.startsWith("<a ")).toBe(true);
    // A border dark enough to see on the light theme (at least 3:1 against the page).
    expect(link).toContain("border border-foreground/60");
    expect(link).toContain("px-5");
    expect(startButton).toContain("px-5");
    expect(link).not.toContain("underline");
    expect(startButton).toContain("min-h-12");
    expect(link).toContain("min-h-12");
  });

  it("hides the readiness choice on a run day (D56)", async () => {
    prisma.workout.findFirst.mockResolvedValue(null);
    prisma.plan.findFirst.mockResolvedValue({
      ...plan,
      days: [
        {
          id: RUN_DAY_ID,
          dayIndex: 0,
          name: "Easy run",
          weekdays: [],
          exercises: [],
          run: { type: "EASY", distanceKm: RUN_KM, targetPaceSecPerKm: null },
        },
      ],
    });
    const html = renderToStaticMarkup(await SessionPage());
    expect(html).not.toContain('name="readiness"');
  });
});

describe("/session in a deload week (D50)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    prisma.workout.findFirst.mockResolvedValue(null);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("labels the week, says why and shows half the sets", async () => {
    vi.setSystemTime(IN_DELOAD_WEEK);
    const html = renderToStaticMarkup(await SessionPage());
    expect(html).toContain("Deload week");
    expect(html).toContain("A lighter week");
    expect(html).toContain("Skip this deload");
    expect(html).toContain("2 sets × 8 reps");
    expect(html).not.toContain("3 sets × 8 reps");
  });

  it("shows the plan's own sets and no label in an ordinary week", async () => {
    vi.setSystemTime(IN_ORDINARY_WEEK);
    const html = renderToStaticMarkup(await SessionPage());
    expect(html).not.toContain("Deload week");
    expect(html).toContain("3 sets × 8 reps");
  });

  it("shows the plan's own sets once the user has skipped the deload", async () => {
    vi.setSystemTime(IN_DELOAD_WEEK);
    prisma.plan.findFirst.mockResolvedValue({
      ...plan,
      deloadSkippedWeek: SKIPPED_WEEK,
    });
    const html = renderToStaticMarkup(await SessionPage());
    expect(html).toContain("3 sets × 8 reps");
    expect(html).not.toContain("Skip this deload");
  });

  it("shows a run day's distance, halved in a deload week", async () => {
    const runPlan = {
      ...plan,
      days: [
        {
          id: RUN_DAY_ID,
          dayIndex: 0,
          name: "Easy run",
          weekdays: [],
          exercises: [],
          run: { type: "EASY", distanceKm: RUN_KM, targetPaceSecPerKm: null },
        },
      ],
    };
    prisma.plan.findFirst.mockResolvedValue(runPlan);
    vi.setSystemTime(IN_ORDINARY_WEEK);
    expect(renderToStaticMarkup(await SessionPage())).toContain("8 km");
    vi.setSystemTime(IN_DELOAD_WEEK);
    expect(renderToStaticMarkup(await SessionPage())).toContain("4 km");
  });
});
