// The body-map follow-up (#60, D58): four bounded questions, asked by buttons, before the
// exercise coach answers. The order and the allowed answers live here, in code; the
// browser sends only answer ids, and the server turns them into the question text, so
// nothing typed or forged becomes the prompt. A pain answer gets the fixed pain reply.
import { REPLIES } from "./guardrails";

export type FollowUpStepId = "where" | "when" | "weight" | "feel";

type FollowUpOption = { id: string; label: string; phrase: string };

export type FollowUpStep = {
  id: FollowUpStepId;
  question: string;
  options: FollowUpOption[];
};

// label: the button; phrase: how the answer reads inside the question to the coach.
export const FOLLOW_UP_STEPS: FollowUpStep[] = [
  {
    id: "where",
    question: "Where did you feel it?",
    options: [
      {
        id: "target",
        label: "The muscle it works",
        phrase: "in the muscle it targets",
      },
      { id: "joint", label: "A joint", phrase: "in a joint" },
      { id: "elsewhere", label: "Somewhere else", phrase: "somewhere else" },
    ],
  },
  {
    id: "when",
    question: "At which point in the rep?",
    options: [
      { id: "bottom", label: "Bottom", phrase: "at the bottom of the rep" },
      { id: "middle", label: "Middle", phrase: "in the middle of the rep" },
      { id: "top", label: "Top", phrase: "at the top of the rep" },
      { id: "whole", label: "The whole rep", phrase: "through the whole rep" },
    ],
  },
  {
    id: "weight",
    question: "The weight, against your usual?",
    options: [
      { id: "lighter", label: "Lighter", phrase: "lighter than usual" },
      { id: "usual", label: "Usual", phrase: "my usual weight" },
      { id: "heavier", label: "Heavier", phrase: "heavier than usual" },
    ],
  },
  {
    id: "feel",
    question: "How did it feel?",
    options: [
      {
        id: "effort",
        label: "Normal effort or burn",
        phrase: "normal effort or a burn",
      },
      { id: "too_easy", label: "Too easy", phrase: "too easy" },
      { id: "too_hard", label: "Too hard", phrase: "too hard" },
      {
        id: "pain",
        label: "Sharp or pinching pain",
        phrase: "sharp or pinching pain",
      },
    ],
  },
];

export type FollowUpAnswers = Record<FollowUpStepId, string>;

export type FollowUpState =
  | { step: FollowUpStepId; answers: Partial<FollowUpAnswers> }
  | { step: "done"; answers: FollowUpAnswers };

export function startFollowUp(): FollowUpState {
  return { step: FOLLOW_UP_STEPS[0].id, answers: {} };
}

const stepById = (id: FollowUpStepId): FollowUpStep =>
  FOLLOW_UP_STEPS.find((step) => step.id === id) as FollowUpStep;

const optionOf = (step: FollowUpStepId, id: string | null) =>
  stepById(step).options.find((option) => option.id === id);

// One answer: the next question, or done after the last. An answer that is not an option
// of the current question, or any answer once done, changes nothing.
export function answerFollowUp(
  state: FollowUpState,
  optionId: string,
): FollowUpState {
  if (state.step === "done" || !optionOf(state.step, optionId)) return state;
  const answers = { ...state.answers, [state.step]: optionId };
  const index = FOLLOW_UP_STEPS.findIndex((step) => step.id === state.step);
  const next = FOLLOW_UP_STEPS[index + 1];
  return next
    ? { step: next.id, answers }
    : { step: "done", answers: answers as FollowUpAnswers };
}

export type FollowUpResult =
  | { kind: "ask"; question: string }
  | { kind: "fixed"; question: string; reply: string };

const SWAP_QUESTION =
  "Swap this exercise: suggest one safe substitution that works the same muscle, using the saved instructions.";

// The turn saved on the message and, unless the answer is pain, sent to the coach.
export function followUpQuestion(
  answers: FollowUpAnswers | "swap",
): FollowUpResult {
  if (answers === "swap") return { kind: "ask", question: SWAP_QUESTION };
  const phrase = (step: FollowUpStepId) =>
    optionOf(step, answers[step])?.phrase ?? "";
  const question = `After my set: I felt it ${phrase("where")}, ${phrase("when")}, with ${phrase("weight")}, and it felt ${phrase("feel")}. Using the saved cues and common mistakes, what should I change for the next set?`;
  return answers.feel === "pain"
    ? { kind: "fixed", question, reply: REPLIES.PAIN_STOP }
    : { kind: "ask", question };
}

export const FOLLOW_UP_FIELD_PREFIX = "followUp_";
export const FOLLOW_UP_SWAP_FIELD = `${FOLLOW_UP_FIELD_PREFIX}swap`;

// The follow-up a form carries: null when it carries none (a typed question), "swap",
// a complete set of valid answers, or "invalid" for anything missing or forged.
export function followUpFromForm(
  get: (key: string) => unknown,
): FollowUpAnswers | "swap" | "invalid" | null {
  if (get(FOLLOW_UP_SWAP_FIELD) != null) return "swap";
  const values = FOLLOW_UP_STEPS.map((step) => {
    const value = get(`${FOLLOW_UP_FIELD_PREFIX}${step.id}`);
    return typeof value === "string" ? value : null;
  });
  if (values.every((value) => value === null)) return null;
  const valid = FOLLOW_UP_STEPS.every((step, i) =>
    optionOf(step.id, values[i]),
  );
  if (!valid) return "invalid";
  return Object.fromEntries(
    FOLLOW_UP_STEPS.map((step, i) => [step.id, values[i]]),
  ) as FollowUpAnswers;
}
