// @vitest-environment jsdom
// The exercise coach chat must read in both themes (dark-mode bug, 6 Dec): the user's bubble
// and the question box take their colours from the theme tokens, as the coach page does, not
// from a fixed light colour under the theme's light text.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseChatActionState } from "@/lib/coach/exerciseChat";

vi.mock("@/app/session/bodyMapActions", () => ({
  askExerciseCoach: vi.fn(),
}));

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

// A fixed background colour. Matches "bg-white" and "bg-[#f5f6f2]"; rejects "bg-background"
// and "bg-foreground/10" (https://regex101.com/?regex=%5Ebg-(white%7C%5C%5B%23%5B0-9a-f%5D%2B%5C%5D)%24).
const FIXED_BACKGROUND = /^bg-(white|\[#[0-9a-f]+\])$/i;

function classesOf(element: Element): string[] {
  return (element.getAttribute("class") ?? "").split(" ").filter(Boolean);
}

describe("ExerciseCoachChat theme colours", () => {
  it("draws the user's bubble from theme tokens, not a fixed light colour", () => {
    render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
    const bubble = screen.getByText("How deep should I go?");
    const classes = classesOf(bubble);
    expect(classes.filter((name) => FIXED_BACKGROUND.test(name))).toEqual([]);
    expect(classes).toContain("bg-foreground/10");
  });

  it("draws the question box from the theme background", () => {
    render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
    const box = screen.getByLabelText("Ask a question about chest");
    const classes = classesOf(box);
    expect(classes.filter((name) => FIXED_BACKGROUND.test(name))).toEqual([]);
    expect(classes).toContain("bg-background");
  });

  // The Explore by muscle panel around the chat is a fixed white card, so in dark mode the
  // chat paints its own theme background; light mode keeps the white card.
  it("paints its own theme background in dark mode so the text sits on a dark fill", () => {
    render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
    const section = screen.getByRole("region", {
      name: "Ask the coach about chest",
    });
    expect(classesOf(section)).toContain("dark:bg-background");
  });

  it("lightens the error text in dark mode so it reads on the dark fill", () => {
    render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
    const classes = classesOf(screen.getByText("The coach could not answer."));
    expect(classes).toContain("text-red-800");
    expect(classes).toContain("dark:text-red-300");
  });
});
