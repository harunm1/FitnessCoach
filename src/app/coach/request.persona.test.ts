// The coach request carries the user's persona into the chat context (#80, D57).
import { beforeEach, describe, expect, it, vi } from "vitest";

const { coachContextFor, loadConversation, userMessagesSince, readPersona } =
  vi.hoisted(() => ({
    coachContextFor: vi.fn(),
    loadConversation: vi.fn(),
    userMessagesSince: vi.fn(),
    readPersona: vi.fn(),
  }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/coach/conversation", () => ({
  coachContextFor,
  loadConversation,
  userMessagesSince,
}));
vi.mock("./persona-cookie", () => ({ readPersona }));
vi.mock("./actions", () => ({}));
import { prepareCoachRequest } from "./request";

const context = {
  goal: "STRENGTH",
  level: "BEGINNER",
  daysPerWeek: 3,
  equipment: [],
  injuries: null,
  sessionLines: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  coachContextFor.mockResolvedValue(context);
  loadConversation.mockResolvedValue(null);
  userMessagesSince.mockResolvedValue(0);
  readPersona.mockResolvedValue("DIRECT");
});

describe("prepareCoachRequest", () => {
  it("puts the chosen persona in the context", async () => {
    const result = await prepareCoachRequest("persona-user-1", "How heavy?");
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.context).toEqual({ ...context, persona: "DIRECT" });
  });

  it("does not read the cookie for a refused request", async () => {
    const result = await prepareCoachRequest("persona-user-2", "");
    expect(result.ok).toBe(false);
    expect(readPersona).not.toHaveBeenCalled();
  });
});
