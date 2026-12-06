// #60, D58: a pain answer in the body-map follow-up gets the fixed pain reply and is
// saved, even when no coach model is configured (verifier finding, 6 Dec).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REPLIES } from "@/lib/coach/guardrails";

const db = vi.hoisted(() => ({
  exerciseFindUnique: vi.fn(),
  conversationFindFirst: vi.fn(),
  conversationCreate: vi.fn(),
  conversationUpdate: vi.fn(),
  messageCreate: vi.fn(),
  transaction: vi.fn(),
}));
const coachChatModel = vi.hoisted(() => vi.fn());

vi.mock("@/lib/auth/session", () => ({
  requireUser: vi.fn().mockResolvedValue({ id: "user-a" }),
}));
vi.mock("@/lib/auth/access", () => ({
  requireTier: vi.fn().mockResolvedValue({ ok: true }),
}));
vi.mock("@/lib/coach/providers", () => ({ coachChatModel }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    exercise: { findUnique: db.exerciseFindUnique },
    conversation: {
      findFirst: db.conversationFindFirst,
      create: db.conversationCreate,
      update: db.conversationUpdate,
    },
    message: { create: db.messageCreate },
    $transaction: db.transaction,
  },
}));

import { askExerciseCoach } from "./bodyMapActions";

const painForm = () => {
  const form = new FormData();
  form.set("followUp_where", "joint");
  form.set("followUp_when", "bottom");
  form.set("followUp_weight", "heavier");
  form.set("followUp_feel", "pain");
  return form;
};

describe("askExerciseCoach follow-up", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    coachChatModel.mockImplementation(() => {
      throw new Error("GEMINI_API_KEY is not set");
    });
    db.exerciseFindUnique.mockResolvedValue({
      id: "bench",
      name: "Bench Press",
      equipment: "barbell",
      primaryMuscles: ["chest"],
      secondaryMuscles: [],
      instructions: [],
      cues: [],
      commonMistakes: [],
    });
    db.conversationFindFirst.mockResolvedValue(null);
    db.conversationCreate.mockResolvedValue({ id: "conv-1" });
    db.messageCreate.mockImplementation((args: unknown) => args);
    db.transaction.mockResolvedValue([]);
  });

  it("answers a pain report with the fixed reply and saves it with no model configured", async () => {
    const result = await askExerciseCoach(
      "chest",
      "bench",
      { status: "idle" } as never,
      painForm(),
    );
    expect(result.status).toBe("success");
    expect(result.turns?.at(-1)).toEqual({
      role: "ASSISTANT",
      content: REPLIES.PAIN_STOP,
    });
    expect(coachChatModel).not.toHaveBeenCalled();
    expect(db.transaction).toHaveBeenCalledOnce();
    expect(db.messageCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          exerciseId: "bench",
          bodyRegion: "chest",
          content: REPLIES.PAIN_STOP,
        }),
      }),
    );
  });

  it("still reports a missing model for an answer that needs the coach", async () => {
    const form = painForm();
    form.set("followUp_feel", "too_hard");
    const result = await askExerciseCoach(
      "chest",
      "bench",
      { status: "idle" } as never,
      form,
    );
    expect(result).toEqual({
      status: "error",
      message:
        "The coach is not configured. Add the selected provider key to .env.",
    });
  });
});
