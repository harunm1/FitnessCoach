// #60, D58: what the exercise panel's chat sends and saves for one turn.
import { describe, expect, it } from "vitest";
import { REPLIES } from "./guardrails";
import { resolveExerciseTurn } from "./exerciseTurn";

const formOf =
  (values: Record<string, string>) =>
  (key: string): string | null =>
    values[key] ?? null;

describe("resolveExerciseTurn", () => {
  it("takes a typed question, trimmed", () => {
    expect(
      resolveExerciseTurn(formOf({ question: "  Where do I feel it? " })),
    ).toEqual({
      ok: true,
      question: "Where do I feel it?",
    });
  });

  it("rejects an empty typed question", () => {
    expect(resolveExerciseTurn(formOf({ question: "   " })).ok).toBe(false);
  });

  it("rejects a typed question over 500 characters", () => {
    const LIMIT = 500;
    expect(
      resolveExerciseTurn(formOf({ question: "a".repeat(LIMIT + 1) })).ok,
    ).toBe(false);
  });

  it("turns follow-up answers into the question for the coach", () => {
    const turn = resolveExerciseTurn(
      formOf({
        followUp_where: "joint",
        followUp_when: "top",
        followUp_weight: "usual",
        followUp_feel: "too_easy",
      }),
    );
    expect(turn).toEqual({
      ok: true,
      question: expect.stringContaining("in a joint"),
    });
  });

  it("gives the fixed pain reply for a pain answer", () => {
    const turn = resolveExerciseTurn(
      formOf({
        followUp_where: "joint",
        followUp_when: "bottom",
        followUp_weight: "heavier",
        followUp_feel: "pain",
      }),
    );
    expect(turn).toEqual({
      ok: true,
      question: expect.stringContaining("pain"),
      fixedReply: REPLIES.PAIN_STOP,
    });
  });

  it("rejects forged follow-up answers", () => {
    expect(resolveExerciseTurn(formOf({ followUp_where: "<script>" })).ok).toBe(
      false,
    );
  });
});
