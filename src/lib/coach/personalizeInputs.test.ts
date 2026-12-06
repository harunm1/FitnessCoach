// Inputs for "Personalize with the coach" (#58): only a gym profile gets a coach plan,
// and avoided muscles come from the injury text the same way onboarding derives them.
import { describe, expect, it, vi } from "vitest";
import { loadPersonalizeInputs } from "./personalizeInputs";

const DAYS_PER_WEEK = 4;
const library = [
  {
    id: "Barbell_Squat",
    category: "strength",
    equipment: "barbell",
    primaryMuscles: ["quadriceps"],
    secondaryMuscles: ["glutes"],
  },
  {
    id: "Pushups",
    category: "strength",
    equipment: "body only",
    primaryMuscles: ["chest"],
    secondaryMuscles: ["triceps"],
  },
];

function database(profile: unknown, activePlan: unknown = null) {
  return {
    profile: { findUnique: vi.fn().mockResolvedValue(profile) },
    exercise: { findMany: vi.fn().mockResolvedValue(library) },
    plan: { findFirst: vi.fn().mockResolvedValue(activePlan) },
  };
}

// A gym profile gives inputs; the string answers have their own tests.
async function inputsFor(db: ReturnType<typeof database>) {
  const result = await loadPersonalizeInputs(db as never, "owner");
  if (typeof result === "string") throw new Error(`no inputs: ${result}`);
  return result;
}

describe("loadPersonalizeInputs", () => {
  it("builds the verifier profile from a gym profile", async () => {
    const db = database({
      trainingMode: "GYM",
      daysPerWeek: DAYS_PER_WEEK,
      equipment: ["barbell"],
      injuries: "Sore Quadriceps after running",
    });
    const result = await inputsFor(db);
    expect(db.profile.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "owner" } }),
    );
    expect(result.profile).toEqual({
      daysPerWeek: DAYS_PER_WEEK,
      equipment: ["barbell"],
      avoidMuscles: ["quadriceps"],
      reportedJoints: [],
    });
    expect(result.library).toEqual(library);
  });

  // Shubham's review of #127: generatePlan writes strength plans only, but the verifier
  // accepts any library id, so a cardio or stretching reply could pass and be saved.
  it("offers the coach strength exercises only, however the category is cased", async () => {
    const db = database({
      trainingMode: "GYM",
      daysPerWeek: DAYS_PER_WEEK,
      equipment: ["barbell"],
      injuries: null,
    });
    db.exercise.findMany.mockResolvedValue([
      ...library,
      { ...library[0], id: "Stair_Climb", category: "cardio" },
      { ...library[0], id: "Hamstring_Stretch", category: "stretching" },
      { ...library[0], id: "Upper_Row", category: "Strength" },
    ]);
    const result = await inputsFor(db);
    expect(result.library.map((exercise) => exercise.id)).toEqual([
      "Barbell_Squat",
      "Pushups",
      "Upper_Row",
    ]);
  });

  it("still takes avoided muscles from the whole library, not only the strength exercises", async () => {
    const db = database({
      trainingMode: "GYM",
      daysPerWeek: DAYS_PER_WEEK,
      equipment: ["barbell"],
      injuries: "tight neck",
    });
    db.exercise.findMany.mockResolvedValue([
      ...library,
      {
        ...library[0],
        id: "Neck_Stretch",
        category: "stretching",
        primaryMuscles: ["neck"],
      },
    ]);
    const result = await inputsFor(db);
    expect(result.profile.avoidMuscles).toEqual(["neck"]);
  });

  // The live prompt lists names (buildPlanPrompt uses name ?? id), so the loader must
  // select them, or the model sees raw ids.
  it("selects the exercise name, which the prompt lists", async () => {
    const db = database({
      trainingMode: "GYM",
      daysPerWeek: DAYS_PER_WEEK,
      equipment: [],
      injuries: null,
    });
    await loadPersonalizeInputs(db as never, "owner");
    expect(db.exercise.findMany).toHaveBeenCalledWith({
      // Plans are built from the shared library only (D65, #281).
      where: { ownerId: null },
      select: expect.objectContaining({ id: true, name: true, category: true }),
    });
  });

  // Main's quiz (src/app/onboarding/actions.ts) passes the joints the user reported as
  // painful, and verifyPlan rejects a slot that loads one or has no joint mapping.
  // Personalize must pass the same joints, or a coach plan could load an injured joint.
  describe("reported joint pain (joint-aware verifier on main)", () => {
    const mapped = [
      { ...library[0], id: "Barbell_Squat" }, // loads the knee
      { ...library[0], id: "Pullups" }, // shoulder, elbow, wrist
      { ...library[0], id: "Mystery_Move" }, // no joint mapping
    ];

    it("passes the joints parsed from the injury text, as the quiz does", async () => {
      const db = database({
        trainingMode: "GYM",
        daysPerWeek: DAYS_PER_WEEK,
        equipment: ["barbell"],
        injuries: "my knee hurts on stairs",
      });
      db.exercise.findMany.mockResolvedValue(mapped);
      const result = await inputsFor(db);
      expect(result.profile.reportedJoints).toEqual(["knee"]);
    });

    it("offers only exercises the verifier would accept: mapped and not loading a reported joint", async () => {
      const db = database({
        trainingMode: "GYM",
        daysPerWeek: DAYS_PER_WEEK,
        equipment: ["barbell"],
        injuries: "my knee hurts on stairs",
      });
      db.exercise.findMany.mockResolvedValue(mapped);
      const result = await inputsFor(db);
      expect(result.library.map((exercise) => exercise.id)).toEqual([
        "Pullups",
      ]);
    });

    it("keeps the whole strength library, mapped or not, when no joint is reported", async () => {
      const db = database({
        trainingMode: "GYM",
        daysPerWeek: DAYS_PER_WEEK,
        equipment: ["barbell"],
        injuries: "I am sore from last week",
      });
      db.exercise.findMany.mockResolvedValue(mapped);
      const result = await inputsFor(db);
      expect(result.profile.reportedJoints).toEqual([]);
      expect(result.library.map((exercise) => exercise.id)).toEqual([
        "Barbell_Squat",
        "Pullups",
        "Mystery_Move",
      ]);
    });
  });

  it("says no-profile without a profile", async () => {
    const db = database(null);
    expect(await loadPersonalizeInputs(db as never, "owner")).toBe(
      "no-profile",
    );
    expect(db.exercise.findMany).not.toHaveBeenCalled();
  });

  it("says running for a running profile, without reading the library", async () => {
    const db = database({
      trainingMode: "RUNNING",
      daysPerWeek: DAYS_PER_WEEK,
      equipment: [],
      injuries: null,
    });
    expect(await loadPersonalizeInputs(db as never, "owner")).toBe("running");
    expect(db.exercise.findMany).not.toHaveBeenCalled();
  });
});

// D54 (#237): a gym-and-running user gets the coach for the strength days of the week
// they have; the run days come back as they are, in their places.
describe("loadPersonalizeInputs for a hybrid week", () => {
  const SIX_WEEKS = 6;
  const EASY_KM = 5;
  const LONG_PACE = 360;
  const LONG_KM = 12.5;
  const STRENGTH_DAYS = 2;
  const hybrid = {
    trainingMode: "BOTH",
    daysPerWeek: DAYS_PER_WEEK,
    equipment: ["barbell"],
    injuries: null,
  };
  const strengthDay = (name: string) => ({ kind: "STRENGTH", name, run: null });
  const easy = {
    kind: "RUN",
    name: "Easy run",
    run: { type: "EASY", distanceKm: EASY_KM, targetPaceSecPerKm: null },
  };
  // Prisma returns a Decimal for distanceKm; a string stands in for it here.
  const long = {
    kind: "RUN",
    name: "Long run",
    run: { type: "LONG", distanceKm: "12.50", targetPaceSecPerKm: LONG_PACE },
  };

  it("asks for as many strength days as the current week has, and returns the week with its run days", async () => {
    const db = database(hybrid, {
      deloadEveryWeeks: SIX_WEEKS,
      days: [strengthDay("Upper"), easy, strengthDay("Lower"), long],
    });
    const result = await inputsFor(db);
    expect(result.profile.daysPerWeek).toBe(STRENGTH_DAYS);
    expect(result.profile.scheduledDeloadEveryWeeks).toBe(SIX_WEEKS);
    expect(result.library).toEqual(library);
    expect(result.week).toEqual([
      { kind: "STRENGTH" },
      {
        kind: "RUN",
        name: "Easy run",
        run: { type: "EASY", distanceKm: EASY_KM, targetPaceSecPerKm: null },
      },
      { kind: "STRENGTH" },
      {
        kind: "RUN",
        name: "Long run",
        run: {
          type: "LONG",
          distanceKm: LONG_KM,
          targetPaceSecPerKm: LONG_PACE,
        },
      },
    ]);
  });

  // DayKind has REST, which a saved coach week cannot hold (WeekDay is strength or run);
  // a rest day must not be handed to the coach as a strength day.
  it("does not count a stored rest day as a strength day", async () => {
    const db = database(hybrid, {
      deloadEveryWeeks: SIX_WEEKS,
      days: [
        strengthDay("Upper"),
        { kind: "REST", name: "Rest", run: null },
        easy,
      ],
    });
    const result = await inputsFor(db);
    expect(result.profile.daysPerWeek).toBe(1);
    expect(result.week?.map((slot) => slot.kind)).toEqual(["STRENGTH", "RUN"]);
  });

  it("reads the active plan's days in week order", async () => {
    const db = database(hybrid, {
      deloadEveryWeeks: SIX_WEEKS,
      days: [strengthDay("Upper"), easy],
    });
    await inputsFor(db);
    expect(db.plan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          days: expect.objectContaining({ orderBy: { dayIndex: "asc" } }),
        }),
      }),
    );
  });

  it("says running, without reading the library, when the week has no strength days", async () => {
    const db = database(hybrid, {
      deloadEveryWeeks: SIX_WEEKS,
      days: [easy, long],
    });
    expect(await loadPersonalizeInputs(db as never, "owner")).toBe("running");
    expect(db.exercise.findMany).not.toHaveBeenCalled();
  });

  it("says no-profile when there is no active week to keep the runs from", async () => {
    const db = database(hybrid, null);
    expect(await loadPersonalizeInputs(db as never, "owner")).toBe(
      "no-profile",
    );
    expect(db.exercise.findMany).not.toHaveBeenCalled();
  });

  it("gives a gym profile no week, so every coach day is a strength day", async () => {
    const db = database(
      { ...hybrid, trainingMode: "GYM" },
      { deloadEveryWeeks: SIX_WEEKS, days: [strengthDay("Upper"), easy] },
    );
    const result = await inputsFor(db);
    expect(result.week).toBeUndefined();
    expect(result.profile.daysPerWeek).toBe(DAYS_PER_WEEK);
  });
});

describe("loadPersonalizeInputs and the deload schedule (D50)", () => {
  const EIGHT_WEEKS = 8;
  const SIX_WEEKS = 6;
  const gym = {
    trainingMode: "GYM",
    daysPerWeek: DAYS_PER_WEEK,
    equipment: [],
    injuries: null,
  };

  it("gives the verifier the active plan's cadence, so the coach cannot push it back", async () => {
    const db = database(gym, { deloadEveryWeeks: EIGHT_WEEKS });
    const result = await inputsFor(db);
    expect(result.profile.scheduledDeloadEveryWeeks).toBe(EIGHT_WEEKS);
    expect(db.plan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "owner", active: true } }),
    );
  });

  it("uses the 6-week default for a plan saved before deloads were stored", async () => {
    const result = await inputsFor(database(gym, { deloadEveryWeeks: null }));
    expect(result.profile.scheduledDeloadEveryWeeks).toBe(SIX_WEEKS);
  });

  it("sets no cadence when the user has no active plan", async () => {
    const result = await inputsFor(database(gym));
    expect(result.profile.scheduledDeloadEveryWeeks).toBeUndefined();
  });
});
