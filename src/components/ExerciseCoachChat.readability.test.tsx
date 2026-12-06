// @vitest-environment jsdom
// The exercise coach chat sits inside the Explore by muscle panel (#228), so it follows
// the same rules as the panel: text at the body size (text-sm is 1 rem on /session) and
// faded text no lighter than 70 percent (4.37:1 at 60 percent on the white card).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseChatActionState } from "@/lib/coach/exerciseChat";

vi.mock("@/app/session/bodyMapActions", () => ({
  askExerciseCoach: vi.fn(),
}));

// A conversation and an error at once, so every conditional block renders.
const shownState: ExerciseChatActionState = {
  status: "error",
  message: "The coach could not answer.",
  turns: [
    { role: "USER", content: "How deep should I go?" },
    { role: "ASSISTANT", content: "Lower the bar to your chest." },
  ],
} as ExerciseChatActionState;

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useActionState: () => [shownState, vi.fn(), false],
}));
import ExerciseCoachChat from "./ExerciseCoachChat";

afterEach(cleanup);

// Splits a class list on whitespace. Matches the gap in "a  b"; rejects "a-b"
// (https://regex101.com/?regex=%5Cs%2B).
const WHITESPACE = /\s+/;
// A faded foreground class with its percentage. Matches "text-foreground/60";
// rejects "border-foreground/10" (https://regex101.com/?regex=%5Etext-foreground%5C%2F(%5Cd%2B)%24).
const FADED_TEXT = /^text-foreground\/(\d+)$/;
const MIN_FADED_PERCENT = 70;

function renderedClasses(): string[] {
  const section = screen.getByRole("region", {
    name: "Ask the coach about chest",
  });
  return [section, ...section.querySelectorAll("*")].flatMap((element) =>
    (element.getAttribute("class") ?? "").split(WHITESPACE),
  );
}

describe("ExerciseCoachChat readability (#228)", () => {
  it("uses no text below the body size", () => {
    render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
    expect(renderedClasses()).not.toContain("text-xs");
  });

  it("fades text no lighter than 70 percent", () => {
    render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
    const tooFaint = renderedClasses().filter((name) => {
      const match = FADED_TEXT.exec(name);
      return match !== null && Number(match[1]) < MIN_FADED_PERCENT;
    });
    expect(tooFaint).toEqual([]);
  });
});
