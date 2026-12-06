import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUser, findMany, loadAvatar, messages, plans } = vi.hoisted(
  () => ({
    plans: vi.fn(),
    requireUser: vi.fn(),
    findMany: vi.fn(),
    loadAvatar: vi.fn(),
    messages: vi.fn(),
  }),
);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    dataExport: { findMany },
    message: { findMany: messages },
    user: { findUnique: async () => ({ coachMemoryClearedAt: null }) },
    plan: { findMany: plans },
  },
}));
vi.mock("./memoryActions", () => ({ clearCoachMemory: vi.fn() }));
vi.mock("@/lib/photos/avatar", () => ({ loadAvatar }));
vi.mock("./actions", () => ({ createDataExport: vi.fn() }));
vi.mock("@/components/auth/sign-out-button", () => ({
  SignOutButton: () => <button type="button">Sign out</button>,
}));
import DataPage from "./page";

const BYTES = 2048;

async function render() {
  return renderToStaticMarkup(await DataPage());
}

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ id: "session-owner", name: "Free Demo" });
  loadAvatar.mockResolvedValue(null);
  findMany.mockResolvedValue([]);
  messages.mockResolvedValue([]);
  plans.mockResolvedValue([]);
});

describe("Your data page", () => {
  it("shows stated preferences and plan changes, for the session user only (#84, D62)", async () => {
    const FOUR_DAYS = 4;
    messages.mockResolvedValue([
      {
        content: "I hate burpees, honestly",
        createdAt: new Date(),
        bodyRegion: null,
        exercise: null,
      },
    ]);
    plans.mockResolvedValue([
      { createdAt: new Date(), source: "COACH", _count: { days: FOUR_DAYS } },
    ]);
    const html = await render();
    expect(plans.mock.calls[0][0].where.userId).toBe("session-owner");
    expect(html).toContain("Said they dislike burpees on ");
    expect(html).toContain("new plan from the coach, 4 training days a week.");
    expect(html).not.toContain("honestly");
    expect(html).not.toContain("Respect these when suggesting");
  });

  it("shows what the coach remembers, read for the session user only (#84, D61)", async () => {
    messages.mockResolvedValue([
      {
        content: "my elbow hurts on the way down",
        createdAt: new Date(),
        bodyRegion: "biceps",
        exercise: { name: "Barbell Curl" },
      },
    ]);
    const html = await render();
    expect(messages.mock.calls[0][0].where.conversation).toEqual({
      userId: "session-owner",
    });
    expect(html).toContain("What the coach remembers");
    expect(html).toContain("(biceps, Barbell Curl).");
    expect(html).not.toContain("elbow");
    expect(html).not.toContain("Ask how that area feels");
  });

  it("lists only the signed-in user's exports, newest first", async () => {
    await render();
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "session-owner" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      }),
    );
  });

  it("offers the three exports", async () => {
    const html = await render();
    expect(html).toContain("Export workout history (CSV)");
    expect(html).toContain("Export coach conversations (CSV)");
    expect(html).toContain("Make the monthly report (PDF)");
  });

  it("says so when there are no exports yet", async () => {
    expect(await render()).toContain("No exports yet");
  });

  it("gives each past export a Download link to its own route", async () => {
    findMany.mockResolvedValue([
      {
        id: "abc123",
        kind: "WORKOUT_CSV",
        bytes: BYTES,
        createdAt: new Date("2026-11-25T15:00:00Z"),
      },
    ]);
    const html = await render();
    expect(html).toContain('href="/api/exports/abc123/download"');
    expect(html).toContain("Workout history (CSV)");
    expect(html).toContain("2 KB");
    expect(html).toContain("Nov 25, 2026");
  });
});
