// The Start button's readiness choice (D56): it is saved on the new workout, and an
// unknown value is dropped rather than written.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUser, redirect, prisma } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
  prisma: {
    plan: { findFirst: vi.fn() },
    workout: { findFirst: vi.fn(), count: vi.fn(), create: vi.fn() },
  },
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("@/lib/prisma", () => ({ prisma }));
import { startOrResumeWorkout } from "./actions";

const form = (readiness?: string) => {
  const data = new FormData();
  if (readiness !== undefined) data.set("readiness", readiness);
  return data;
};

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ id: "owner" });
  prisma.plan.findFirst.mockResolvedValue({ id: 5, days: [{ id: 11 }] });
  prisma.workout.findFirst.mockResolvedValue(null);
  prisma.workout.count.mockResolvedValue(0);
  prisma.workout.create.mockResolvedValue({ id: 99 });
});

const createdReadiness = () =>
  prisma.workout.create.mock.calls[0][0].data.readiness;

describe("startOrResumeWorkout readiness", () => {
  it.each(["TIRED", "SORE", "SHORT_ON_TIME"])("saves %s", async (level) => {
    await expect(startOrResumeWorkout(form(level))).rejects.toThrow(
      "redirect:/session/99",
    );
    expect(createdReadiness()).toBe(level);
  });

  it("saves no choice for feeling fine, a missing field or an unknown value", async () => {
    for (const data of [form(""), form(), form("FINE"), undefined]) {
      prisma.workout.create.mockClear();
      await expect(startOrResumeWorkout(data)).rejects.toThrow("redirect:");
      expect(createdReadiness()).toBeNull();
    }
  });

  it("an open workout keeps the choice it started with", async () => {
    prisma.workout.findFirst.mockResolvedValue({ id: 7 });
    await expect(startOrResumeWorkout(form("SORE"))).rejects.toThrow(
      "redirect:/session/7",
    );
    expect(prisma.workout.create).not.toHaveBeenCalled();
  });
});
