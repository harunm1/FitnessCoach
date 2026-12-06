// The "Personalize with the coach" Server Action (#58): authentication first, then the
// #107 plan-request claim before any model call, then save and refresh.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UNAVAILABLE_MESSAGE } from "@/lib/coach/personalize";

const mocks = vi.hoisted(() => ({
  requireTier: vi.fn(),
  claim: vi.fn(),
  generatePlan: vi.fn(),
  coachModel: vi.fn(),
  saveCoachWeek: vi.fn(),
  loadInputs: vi.fn(),
  revalidatePath: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/prisma", () => ({ prisma: { tag: "db" } }));
vi.mock("@/lib/auth/access", () => ({ requireTier: mocks.requireTier }));
vi.mock("@/lib/auth/plan-rate-limit", () => ({
  claimCoachPlanRequest: mocks.claim,
}));
vi.mock("@/lib/coach/generatePlan", () => ({
  generatePlan: mocks.generatePlan,
}));
vi.mock("@/lib/coach/providers", () => ({ coachModel: mocks.coachModel }));
vi.mock("@/lib/coach/coachSink", () => ({ prismaCoachSink: () => vi.fn() }));
const DEMO_PLANS = [{ tag: "cached plan" }];
vi.mock("@/lib/coach/demoPlans", () => ({ demoPlans: () => DEMO_PLANS }));
vi.mock("@/lib/coach/saveWeek", () => ({
  saveCoachWeek: mocks.saveCoachWeek,
}));
vi.mock("@/lib/coach/personalizeInputs", () => ({
  loadPersonalizeInputs: mocks.loadInputs,
}));
import { personalizeWithCoach } from "./personalize-action";

const UNAUTHORISED = 401;
const COOLDOWN_SECONDS = 30;
const SETS = 3;
const REPS = 10;
const REST_SECONDS = 90;
const RPE = 7;
const EASY_KM = 5;
const slot = {
  sets: SETS,
  reps: REPS,
  restSeconds: REST_SECONDS,
  rpe: RPE,
} as const;
const day = {
  name: "Day 1",
  exercises: [{ exerciseId: "Pushups", ...slot }],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireTier.mockResolvedValue({ ok: true, user: { id: "owner" } });
  mocks.loadInputs.mockResolvedValue({
    profile: { daysPerWeek: 1, equipment: ["body only"], avoidMuscles: [] },
    library: [],
  });
  mocks.claim.mockResolvedValue({ allowed: true, retryAfterSeconds: 0 });
  mocks.generatePlan.mockResolvedValue({
    plan: { name: "Coach plan", days: [day] },
    source: "COACH",
    attempts: 1,
    cached: false,
  });
  mocks.saveCoachWeek.mockResolvedValue({ planId: 1 });
});

describe("personalizeWithCoach", () => {
  it.each([[UNAUTHORISED, "Sign in again."]])(
    "stops at authentication (%i) before the claim or any model call",
    async (status, message) => {
      mocks.requireTier.mockResolvedValue({
        ok: false,
        status,
        message: "Sign in again.",
      });
      expect(await personalizeWithCoach()).toEqual({
        status: "error",
        message,
      });
      expect(mocks.claim).not.toHaveBeenCalled();
      expect(mocks.generatePlan).not.toHaveBeenCalled();
    },
  );

  // #51: every tier can request a plan; only the coach chat is a pro feature. An expired
  // trial resolves to FREE inside requireTier, so FREE in the list covers it too.
  it("lets every tier request a plan, FREE and an expired TRIAL included (#51)", async () => {
    await personalizeWithCoach();
    const [allowed] = mocks.requireTier.mock.calls[0] ?? [];
    expect(allowed).toEqual(
      expect.arrayContaining(["FREE", "TRIAL", "PRO", "ADMIN"]),
    );
  });

  it("returns a generic error, with no claim or model call, when the access lookup throws", async () => {
    mocks.requireTier.mockRejectedValue(new Error("connection refused: db"));
    expect(await personalizeWithCoach()).toEqual({
      status: "error",
      message: UNAVAILABLE_MESSAGE,
    });
    expect(mocks.claim).not.toHaveBeenCalled();
    expect(mocks.coachModel).not.toHaveBeenCalled();
    expect(mocks.generatePlan).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("claims for the session user before the model, saves a coach plan as strength days and refreshes the session screen", async () => {
    const state = await personalizeWithCoach();
    expect(state.status).toBe("saved");
    expect(mocks.loadInputs).toHaveBeenCalledWith({ tag: "db" }, "owner");
    expect(mocks.claim).toHaveBeenCalledWith({ tag: "db" }, "owner");
    expect(mocks.claim.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.coachModel.mock.invocationCallOrder[0],
    );
    expect(mocks.claim.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.generatePlan.mock.invocationCallOrder[0],
    );
    // Saved through saveCoachWeek, which keeps the old plan's deload schedule (D50).
    expect(mocks.saveCoachWeek).toHaveBeenCalledWith({ tag: "db" }, "owner", {
      name: "Coach plan",
      days: [{ kind: "STRENGTH", ...day }],
      deloadEveryWeeks: undefined,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/session");
  });

  // D54 (#237): a hybrid week saves the coach's strength days with the old run days.
  it("saves a hybrid week through saveCoachWeek with the run days in their places", async () => {
    const run = {
      kind: "RUN" as const,
      name: "Easy run",
      run: {
        type: "EASY" as const,
        distanceKm: EASY_KM,
        targetPaceSecPerKm: null,
      },
    };
    mocks.loadInputs.mockResolvedValue({
      profile: { daysPerWeek: 1, equipment: ["body only"], avoidMuscles: [] },
      library: [],
      week: [run, { kind: "STRENGTH" }],
    });
    expect((await personalizeWithCoach()).status).toBe("saved");
    expect(mocks.saveCoachWeek).toHaveBeenCalledWith({ tag: "db" }, "owner", {
      name: "Coach plan",
      days: [run, { kind: "STRENGTH", ...day }],
      deloadEveryWeeks: undefined,
    });
  });

  // D12: deleting demoPlans or the log sink from the action must fail a test.
  it("hands generatePlan the demo plans and the call-log sink (D12, #41)", async () => {
    await personalizeWithCoach();
    const [, , , options] = mocks.generatePlan.mock.calls[0] ?? [];
    expect(options.demoPlans).toBe(DEMO_PLANS);
    expect(options.log).toEqual(expect.any(Function));
    expect(options.takeProviderEvents).toEqual(expect.any(Function));
  });

  it("logs a swallowed failure on the server with the step and the user id", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = new Error("db down");
    mocks.saveCoachWeek.mockRejectedValue(boom);
    await personalizeWithCoach();
    expect(spy).toHaveBeenCalledWith("personalize: save failed", "owner", boom);
    spy.mockRestore();
  });

  it("returns the cooldown and does not refresh when the claim is refused", async () => {
    mocks.claim.mockResolvedValue({
      allowed: false,
      retryAfterSeconds: COOLDOWN_SECONDS,
      message: "Please wait 30 seconds before requesting another plan.",
    });
    expect(await personalizeWithCoach()).toEqual({
      status: "error",
      message: "Please wait 30 seconds before requesting another plan.",
      retryAfterSeconds: COOLDOWN_SECONDS,
    });
    expect(mocks.generatePlan).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("keeps the current plan when provider keys are missing", async () => {
    mocks.coachModel.mockImplementationOnce(() => {
      throw new Error("GROQ_API_KEY is not set");
    });
    expect((await personalizeWithCoach()).status).toBe("kept");
    expect(mocks.saveCoachWeek).not.toHaveBeenCalled();
  });
});
