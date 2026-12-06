// One turn of the exercise panel's chat (#60, D58): a typed question, or the answers to
// the body-map follow-up. Either way the result is the text saved as the user's message;
// a pain answer also carries the fixed reply, so no model is asked.
import { z } from "zod";
import { followUpFromForm, followUpQuestion } from "./bodyMapFollowUp";

const MAX_QUESTION_CHARS = 500;
const questionSchema = z.string().trim().min(1).max(MAX_QUESTION_CHARS);

export type ExerciseTurn =
  | { ok: true; question: string; fixedReply?: string }
  | { ok: false; message: string };

export function resolveExerciseTurn(
  get: (key: string) => unknown,
): ExerciseTurn {
  const followUp = followUpFromForm(get);
  if (followUp === "invalid") {
    return { ok: false, message: "Pick an answer for each question." };
  }
  if (followUp !== null) {
    const result = followUpQuestion(followUp);
    return result.kind === "fixed"
      ? { ok: true, question: result.question, fixedReply: result.reply }
      : { ok: true, question: result.question };
  }
  const parsed = questionSchema.safeParse(get("question"));
  return parsed.success
    ? { ok: true, question: parsed.data }
    : {
        ok: false,
        message: parsed.error.issues[0]?.message ?? "Enter a question.",
      };
}
