// The "Skip this deload" action (D50, #226): owner-only, only the signed-in user's
// active plan, and only during a deload week.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requireUser, revalidatePath, prisma } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  revalidatePath: vi.fn(),
  prisma: { plan: { findFirst: vi.fn(), updateMany: vi.fn() } },
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("next/cache", () => ({ revalidatePath }));
import { skipDeloadWeek } from "./deloadActions";

const PLAN_ID = 5;
const WEEK_SIX = 6;
const IN_WEEK_SIX = new Date("2026-12-07T17:00:00Z");
const IN_WEEK_SEVEN = new Date("2026-12-14T17:00:00Z");
const activePlan = {
  id: PLAN_ID,
  createdAt: new Date("2026-11-02T17:00:00Z"),
  deloadFrom: null,
  deloadEveryWeeks: null,
  deloadSkippedWeek: null,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  requireUser.mockResolvedValue({ id: "owner" });
  prisma.plan.findFirst.mockResolvedValue(activePlan);
  prisma.plan.updateMany.mockResolvedValue({ count: 1 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("skipDeloadWeek", () => {
  it("records this week as skipped on the signed-in user's active plan", async () => {
    vi.setSystemTime(IN_WEEK_SIX);
    await skipDeloadWeek();
    expect(prisma.plan.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: "owner", active: true } }),
    );
    expect(prisma.plan.updateMany).toHaveBeenCalledWith({
      where: { id: PLAN_ID, userId: "owner", active: true },
      data: { deloadSkippedWeek: WEEK_SIX },
    });
    expect(revalidatePath).toHaveBeenCalledWith("/session");
  });

  it("changes nothing outside a deload week", async () => {
    vi.setSystemTime(IN_WEEK_SEVEN);
    await skipDeloadWeek();
    expect(prisma.plan.updateMany).not.toHaveBeenCalled();
  });

  it("changes nothing for a user with no active plan", async () => {
    vi.setSystemTime(IN_WEEK_SIX);
    prisma.plan.findFirst.mockResolvedValue(null);
    await skipDeloadWeek();
    expect(prisma.plan.updateMany).not.toHaveBeenCalled();
  });

  it("asks for a signed-in user before reading any plan", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(skipDeloadWeek()).rejects.toThrow("NEXT_REDIRECT");
    expect(prisma.plan.findFirst).not.toHaveBeenCalled();
  });
});
