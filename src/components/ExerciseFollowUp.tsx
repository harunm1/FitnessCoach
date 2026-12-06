"use client";

import { useState } from "react";
import {
  FOLLOW_UP_FIELD_PREFIX,
  FOLLOW_UP_STEPS,
  FOLLOW_UP_SWAP_FIELD,
  answerFollowUp,
  startFollowUp,
  type FollowUpState,
} from "@/lib/coach/bodyMapFollowUp";

type ExerciseFollowUpProps = {
  formAction: (formData: FormData) => void;
  isPending: boolean;
};

const buttonClass =
  "min-h-11 border border-foreground/20 px-3 text-sm font-semibold transition-opacity hover:opacity-85 disabled:cursor-wait disabled:opacity-60";

// The body-map follow-up (#60, D58): one question at a time, answered by tapping, so
// nobody types between sets. The last answer and "Swap this exercise" submit the
// exercise chat's form with answer ids only; the server writes the question.
export default function ExerciseFollowUp({
  formAction,
  isPending,
}: ExerciseFollowUpProps) {
  const [state, setState] = useState<FollowUpState>(startFollowUp);
  if (state.step === "done") return null; // the last step submits instead
  const index = FOLLOW_UP_STEPS.findIndex((step) => step.id === state.step);
  const step = FOLLOW_UP_STEPS[index];
  const isLast = index === FOLLOW_UP_STEPS.length - 1;
  // After a submit the form's data is already read; the flow starts again for the next set.
  const restartSoon = () => setTimeout(() => setState(startFollowUp()), 0);

  return (
    <section aria-label="How did that set feel?" className="mt-4">
      <h5 className="m-0 text-sm font-semibold">How did that set feel?</h5>
      <form action={formAction} className="mt-2" onSubmit={restartSoon}>
        {Object.entries(state.answers).map(([id, value]) => (
          <input
            key={id}
            name={`${FOLLOW_UP_FIELD_PREFIX}${id}`}
            type="hidden"
            value={value}
          />
        ))}
        <p className="m-0 text-sm text-foreground/80">
          {step.question}{" "}
          <span className="text-foreground/70">
            ({index + 1} of {FOLLOW_UP_STEPS.length})
          </span>
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          {step.options.map((option) =>
            isLast ? (
              <button
                className={buttonClass}
                disabled={isPending}
                key={option.id}
                name={`${FOLLOW_UP_FIELD_PREFIX}${step.id}`}
                type="submit"
                value={option.id}
              >
                {option.label}
              </button>
            ) : (
              <button
                className={buttonClass}
                disabled={isPending}
                key={option.id}
                onClick={() => setState((s) => answerFollowUp(s, option.id))}
                type="button"
              >
                {option.label}
              </button>
            ),
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4">
          <button
            className="min-h-11 text-sm underline underline-offset-4 disabled:opacity-60"
            disabled={isPending}
            name={FOLLOW_UP_SWAP_FIELD}
            type="submit"
            value="1"
          >
            Swap this exercise
          </button>
          {index > 0 && (
            <button
              className="min-h-11 text-sm underline underline-offset-4 disabled:opacity-60"
              disabled={isPending}
              onClick={() => setState(startFollowUp())}
              type="button"
            >
              Start over
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
