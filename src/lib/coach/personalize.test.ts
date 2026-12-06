// "Personalize with the coach" (#58): the order of steps and what the user is told.
import { describe, expect, it, vi, type Mock } from "vitest";
import {
  CACHED_MESSAGE,
  KEPT_MESSAGE,
  NO_PROFILE_MESSAGE,
  RUNNING_MESSAGE,
  SAVE_FAILED_MESSAGE,
  SAVED_MESSAGE,
  UNAVAILABLE_MESSAGE,
  personalizePlan,
  type PersonalizeSteps,
} from "./personalize";
import { generatePlan, type GeneratedPlan } from "./generatePlan";
import { loadPersonalizeInputs } from "./personalizeInputs";
import { ProviderError } from "./providers";

const COOLDOWN_SECONDS = 42;
const HTTP_UNAVAILABLE = 503;
const DAYS_PER_WEEK = 3;
const plan = { name: "3-day coach plan", days: [] };
const inputs = {
  profile: {
    daysPerWeek: DAYS_PER_WEEK,
    equipment: ["dumbbell"],
    avoidMuscles: [],
  },
  library: [],
};
const coachPlan: GeneratedPlan = {
  plan,
  source: "COACH",
  attempts: 1,
  cached: false,
};
const rulePlan: GeneratedPlan = { ...coachPlan, source: "DEFAULT" };

type MockedStep = Exclude<keyof PersonalizeSteps, "onError">;
type StepMocks = { [K in MockedStep]: Mock<PersonalizeSteps[K]> };

function steps(overrides: Partial<StepMocks> = {}): StepMocks {
  return {
    loadInputs: vi.fn().mockResolvedValue(inputs),
    claim: vi.fn().mockResolvedValue({ allowed: true, retryAfterSeconds: 0 }),
    generate: vi.fn().mockResolvedValue(coachPlan),
    save: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("personalizePlan", () => {
  it("saves a verified coach plan, after validation and the request claim", async () => {
    const s = steps();
    expect(await personalizePlan(s)).toEqual({
      status: "saved",
      message: SAVED_MESSAGE,
    });
    expect(s.generate).toHaveBeenCalledWith(inputs.profile, inputs.library);
    expect(s.save).toHaveBeenCalledWith(plan);
    const order = [s.loadInputs, s.claim, s.generate, s.save].map(
      (fn) => fn.mock.invocationCallOrder[0],
    );
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("returns the remaining cooldown and calls no model when the claim is refused", async () => {
    const s = steps({
      claim: vi.fn().mockResolvedValue({
        allowed: false,
        retryAfterSeconds: COOLDOWN_SECONDS,
        message: "Please wait 42 seconds before requesting another plan.",
      }),
    });
    expect(await personalizePlan(s)).toEqual({
      status: "error",
      message: "Please wait 42 seconds before requesting another plan.",
      retryAfterSeconds: COOLDOWN_SECONDS,
    });
    expect(s.generate).not.toHaveBeenCalled();
    expect(s.save).not.toHaveBeenCalled();
  });

  it("claims nothing and calls no model without a profile", async () => {
    const s = steps({ loadInputs: vi.fn().mockResolvedValue("no-profile") });
    expect(await personalizePlan(s)).toEqual({
      status: "error",
      message: NO_PROFILE_MESSAGE,
    });
    expect(s.claim).not.toHaveBeenCalled();
    expect(s.generate).not.toHaveBeenCalled();
  });

  // A runner who finished the quiz must not be told to redo it: that would replace their
  // running week (verifier finding on #127). D54 (#237): a hybrid user now gets a coach
  // plan, so only a running week gets this answer, and it says what the button does.
  it("tells a running user what the button rewrites and that their running week stays, with no claim or model call", async () => {
    const s = steps({ loadInputs: vi.fn().mockResolvedValue("running") });
    const state = await personalizePlan(s);
    expect(state).toEqual({ status: "error", message: RUNNING_MESSAGE });
    expect(RUNNING_MESSAGE).not.toContain("Finish the quiz");
    expect(RUNNING_MESSAGE).not.toContain("gym plans only");
    expect(RUNNING_MESSAGE).toContain("stays as it is");
    // A running-only week can hold one or two strength days (D9), which the button leaves
    // alone, so the message must not say it rewrites "your" gym days (verifier, #239).
    expect(RUNNING_MESSAGE).not.toContain("gym days of your week");
    expect(RUNNING_MESSAGE).toContain("gym-and-running");
    expect(s.claim).not.toHaveBeenCalled();
    expect(s.generate).not.toHaveBeenCalled();
    expect(s.save).not.toHaveBeenCalled();
  });

  // D54 (#237), found in the demo video of 6 Dec: a gym-and-running user was refused.
  describe("a hybrid week", () => {
    const EASY_KM = 5;
    const LONG_KM = 12;
    const LONG_PACE = 360;
    const STRENGTH_DAYS = 2;
    const DELOAD_EVERY_WEEKS = 6;
    const SETS = 3;
    const REPS = 10;
    const REST_SECONDS = 90;
    const RPE = 7;
    const exercise = {
      sets: SETS,
      reps: REPS,
      restSeconds: REST_SECONDS,
      rpe: RPE,
    };
    const easyRun = {
      kind: "RUN" as const,
      name: "Easy run",
      run: {
        type: "EASY" as const,
        distanceKm: EASY_KM,
        targetPaceSecPerKm: null,
      },
    };
    const longRun = {
      kind: "RUN" as const,
      name: "Long run",
      run: {
        type: "LONG" as const,
        distanceKm: LONG_KM,
        targetPaceSecPerKm: LONG_PACE,
      },
    };
    const upper = {
      name: "Upper",
      exercises: [{ exerciseId: "Pushups", ...exercise }],
    };
    const lower = {
      name: "Lower",
      exercises: [{ exerciseId: "Barbell_Squat", ...exercise }],
    };
    const strengthSlot = { kind: "STRENGTH" as const };
    const hybridInputs = {
      profile: {
        daysPerWeek: STRENGTH_DAYS,
        equipment: ["barbell"],
        avoidMuscles: [],
      },
      library: [],
      week: [strengthSlot, easyRun, strengthSlot, longRun],
    };
    const hybridPlan: GeneratedPlan = {
      ...coachPlan,
      plan: {
        name: "Coach plan",
        days: [upper, lower],
        deloadEveryWeeks: DELOAD_EVERY_WEEKS,
      },
    };

    it("asks the coach for the strength days and saves them with the old run days in their places", async () => {
      const s = steps({
        loadInputs: vi.fn().mockResolvedValue(hybridInputs),
        generate: vi.fn().mockResolvedValue(hybridPlan),
      });
      expect(await personalizePlan(s)).toEqual({
        status: "saved",
        message: SAVED_MESSAGE,
      });
      expect(s.claim).toHaveBeenCalledTimes(1);
      expect(s.generate).toHaveBeenCalledWith(hybridInputs.profile, []);
      expect(s.save).toHaveBeenCalledWith({
        name: "Coach plan",
        days: [
          { kind: "STRENGTH", ...upper },
          easyRun,
          { kind: "STRENGTH", ...lower },
          longRun,
        ],
        deloadEveryWeeks: DELOAD_EVERY_WEEKS,
      });
    });

    it("keeps the current week when the coach's day count does not match its strength days", async () => {
      const s = steps({
        loadInputs: vi.fn().mockResolvedValue(hybridInputs),
        generate: vi.fn().mockResolvedValue({
          ...hybridPlan,
          plan: { name: "Coach plan", days: [upper] },
        }),
      });
      expect(await personalizePlan(s)).toEqual({
        status: "kept",
        message: KEPT_MESSAGE,
      });
      expect(s.save).not.toHaveBeenCalled();
    });
  });

  it("reports each swallowed failure to onError with its step, so it reaches the server log", async () => {
    const boom = new Error("db down");
    const onError = vi.fn();
    await personalizePlan({
      ...steps({ claim: vi.fn().mockRejectedValue(boom) }),
      onError,
    });
    await personalizePlan({
      ...steps({ generate: vi.fn().mockRejectedValue(boom) }),
      onError,
    });
    await personalizePlan({
      ...steps({ save: vi.fn().mockRejectedValue(boom) }),
      onError,
    });
    await personalizePlan({
      ...steps({ loadInputs: vi.fn().mockRejectedValue(boom) }),
      onError,
    });
    expect(onError.mock.calls).toEqual([
      ["claim", boom],
      ["generate", boom],
      ["save", boom],
      ["load", boom],
    ]);
  });

  it("keeps the current plan when the coach falls back to the rule-based plan (verifier rejection or provider down)", async () => {
    const s = steps({ generate: vi.fn().mockResolvedValue(rulePlan) });
    expect(await personalizePlan(s)).toEqual({
      status: "kept",
      message: KEPT_MESSAGE,
    });
    expect(s.save).not.toHaveBeenCalled();
  });

  it("keeps the current plan when generation throws", async () => {
    const s = steps({
      generate: vi.fn().mockRejectedValue(new Error("not enough exercises")),
    });
    expect((await personalizePlan(s)).status).toBe("kept");
    expect(s.save).not.toHaveBeenCalled();
  });

  // GeneratedPlan.cached: a plan written earlier must not be called new (D12).
  it("saves a cached demo plan without calling it new", async () => {
    const s = steps({
      generate: vi.fn().mockResolvedValue({ ...coachPlan, cached: true }),
    });
    expect(await personalizePlan(s)).toEqual({
      status: "saved",
      message: CACHED_MESSAGE,
    });
    expect(s.save).toHaveBeenCalledWith(plan);
  });

  it("returns an error state, with no model call, when loading the profile fails", async () => {
    const s = steps({ loadInputs: vi.fn().mockRejectedValue(new Error("db")) });
    expect(await personalizePlan(s)).toEqual({
      status: "error",
      message: UNAVAILABLE_MESSAGE,
    });
    expect(s.claim).not.toHaveBeenCalled();
    expect(s.generate).not.toHaveBeenCalled();
  });

  it("returns an error state, with no model call, when the claim fails", async () => {
    const s = steps({
      claim: vi
        .fn()
        .mockRejectedValue(new Error("Account unavailable for plan requests.")),
    });
    expect(await personalizePlan(s)).toEqual({
      status: "error",
      message: UNAVAILABLE_MESSAGE,
    });
    expect(s.generate).not.toHaveBeenCalled();
  });

  it("reports a failed save without claiming the plan changed", async () => {
    const s = steps({ save: vi.fn().mockRejectedValue(new Error("SQL")) });
    expect(await personalizePlan(s)).toEqual({
      status: "error",
      message: SAVE_FAILED_MESSAGE,
    });
  });
});

// What the user is told, in the words the design notes give (D12 and #51).
describe("personalize messages", () => {
  // docs/ARCHITECTURE.md, D12 "How the screen says so", is the source of this sentence.
  it("says a cached plan was written earlier, in D12's wording", () => {
    expect(CACHED_MESSAGE).toBe(
      "The coach is busy right now, so here is a plan it wrote earlier for a profile like yours.",
    );
  });

  // The claim is spent even when the provider fails (plan-rate-limit.ts), so the user
  // is told about the one-minute wait instead of hitting the cooldown on a second tap.
  it("tells the user a kept plan costs a one-minute wait before the next try", () => {
    expect(KEPT_MESSAGE).toContain("your current plan stays");
    expect(KEPT_MESSAGE).toContain("minute");
  });
});

// The issue's cases through the real generatePlan, with only the model mocked.
describe("personalizePlan with the real generatePlan", () => {
  const SETS = 3;
  const REPS = 10;
  const REST_SECONDS = 90;
  const RPE = 7;
  const strengthLibrary = ["Pushups", "Bodyweight_Squat", "Crunches", "Plank"];
  const library = strengthLibrary.map((id) => ({
    id,
    name: id.replaceAll("_", " "),
    category: "strength",
    equipment: "body only",
    primaryMuscles: [id === "Pushups" ? "chest" : "quadriceps"],
    secondaryMuscles: [],
  }));
  const profile = {
    daysPerWeek: 1,
    equipment: ["body only"],
    avoidMuscles: [],
  };
  const slot = (exercise: string) => ({
    exercise,
    sets: SETS,
    reps: REPS,
    restSeconds: REST_SECONDS,
    rpe: RPE,
  });
  const reply = (...exercises: string[]) => ({
    name: "Coach plan",
    days: [{ name: "Day 1", exercises: exercises.map(slot) }],
  });
  const realSteps = (model: (prompt: string) => Promise<unknown>) =>
    steps({
      loadInputs: vi.fn().mockResolvedValue({ profile, library }),
      generate: vi.fn((p, l) => generatePlan(model, p, l)),
    });

  // The issue's success case: a valid model reply goes through the real generatePlan,
  // is verified, mapped from names to ids, and reaches the save as a coach plan.
  it("saves a valid model reply, stored by exercise id, and offers the model names not ids", async () => {
    const prompts: string[] = [];
    const s = realSteps(async (prompt) => {
      prompts.push(prompt);
      return reply("Pushups", "Bodyweight Squat");
    });
    expect(await personalizePlan(s)).toEqual({
      status: "saved",
      message: SAVED_MESSAGE,
    });
    const prompt = prompts[0] ?? "";
    expect(prompt).toContain("Bodyweight Squat");
    expect(prompt).not.toContain("Bodyweight_Squat");
    expect(s.save).toHaveBeenCalledTimes(1);
    const first = s.save.mock.calls[0]?.[0]?.days[0];
    const ids =
      first?.kind === "STRENGTH"
        ? first.exercises.map((e) => e.exerciseId)
        : [];
    expect(ids).toEqual(["Pushups", "Bodyweight_Squat"]);
  });

  // Shubham's reproduction on #127: with the real generator and a mocked model, a plan of
  // cardio and stretching passed verification and reached the save, because the loader
  // offered every category. The real loader now filters, so the verifier rejects it.
  it("keeps the current plan when the model answers with cardio or stretching, through the real loader", async () => {
    const everyCategory = [
      ...library,
      {
        ...library[0],
        id: "Stair_Climb",
        name: "Stair Climb",
        category: "cardio",
      },
      {
        ...library[0],
        id: "Hamstring_Stretch",
        name: "Hamstring Stretch",
        category: "stretching",
      },
    ];
    const database = {
      profile: {
        findUnique: vi.fn().mockResolvedValue({
          trainingMode: "GYM",
          daysPerWeek: 1,
          equipment: [],
          injuries: null,
        }),
      },
      exercise: { findMany: vi.fn().mockResolvedValue(everyCategory) },
      // No active plan, so no deload cadence is checked (D50).
      plan: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    const s = steps({
      loadInputs: vi.fn(() =>
        loadPersonalizeInputs(database as never, "owner"),
      ),
      generate: vi.fn((p, l) =>
        generatePlan(
          async () => reply("Stair Climb", "Hamstring Stretch"),
          p,
          l,
        ),
      ),
    });
    expect((await personalizePlan(s)).status).toBe("kept");
    expect(s.save).not.toHaveBeenCalled();
  });

  it("keeps the current plan when the verifier rejects every reply", async () => {
    const s = realSteps(async () => ({ name: "Bad", days: [] }));
    expect((await personalizePlan(s)).status).toBe("kept");
    expect(s.save).not.toHaveBeenCalled();
    await expect(s.generate.mock.results[0]?.value).resolves.toMatchObject({
      source: "DEFAULT",
    });
  });

  it("keeps the current plan when the provider is down", async () => {
    const s = realSteps(async () => {
      throw new ProviderError("HTTP 503", "Groq", HTTP_UNAVAILABLE);
    });
    expect((await personalizePlan(s)).status).toBe("kept");
    expect(s.save).not.toHaveBeenCalled();
    await expect(s.generate.mock.results[0]?.value).resolves.toMatchObject({
      source: "DEFAULT",
    });
  });
});
