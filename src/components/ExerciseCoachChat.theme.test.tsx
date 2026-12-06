// @vitest-environment jsdom
// The exercise coach chat in Explore by muscle must read in both themes. The app theme only
// remaps a few fixed colours (bg-white, the green accent), so a hex background such as
// bg-[#f5f6f2] stays a light bar under the light text of dark mode. The question bubble and
// the box use theme tokens instead, which follow the theme (dark-mode bug, 6 Dec).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExerciseChatActionState } from "@/lib/coach/exerciseChat";

vi.mock("@/app/session/bodyMapActions", () => ({
  askExerciseCoach: vi.fn(),
}));

const QUESTION = "How deep should I go?";
const ANSWER = "Lower the bar to your chest.";
const shownState: ExerciseChatActionState = {
  status: "idle",
  message: "",
  turns: [
    { role: "USER", content: QUESTION },
    { role: "ASSISTANT", content: ANSWER },
  ],
} as ExerciseChatActionState;

vi.mock("react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react")>()),
  useActionState: () => [shownState, vi.fn(), false],
}));
import ExerciseCoachChat from "./ExerciseCoachChat";

afterEach(cleanup);

const GREEN_ACCENT = "bg-[#245c43]";
// A fixed light background class. Matches "bg-white" and "bg-[#f5f6f2]"; rejects
// "bg-foreground/10" and the green accent "bg-[#245c43]" (the theme remaps that one).
// Tester: https://regex101.com/?regex=%5Ebg-(white%7C%5C%5B%23%5B0-9a-f%5D%2B%5C%5D)%24&flags=&testString=bg-white%0Abg-%5B%23f5f6f2%5D
const FIXED_BACKGROUND = /^bg-(white|\[#[0-9a-f]+\])$/;

function renderInDark() {
  return render(
    <div className="dark" data-theme="dark">
      <ExerciseCoachChat exerciseId="bench" muscle="chest" />
    </div>,
  );
}

const classesOf = (element: Element) =>
  (element.getAttribute("class") ?? "").split(" ");

describe("ExerciseCoachChat in dark mode", () => {
  it("shows the user's own question on a theme-token bubble with theme text", () => {
    renderInDark();
    const bubble = screen.getByText(QUESTION).closest("li");
    expect(bubble).not.toBeNull();
    const classes = classesOf(bubble as Element);
    expect(classes).toContain("bg-foreground/10");
    expect(classes).toContain("text-foreground");
    expect(classes.some((name) => FIXED_BACKGROUND.test(name))).toBe(false);
  });

  it("gives the question box the theme background, not white", () => {
    renderInDark();
    const box = screen.getByRole("textbox", {
      name: "Ask a question about chest",
    });
    const classes = classesOf(box);
    expect(classes).toContain("bg-background");
    expect(classes).toContain("text-foreground");
    expect(classes).not.toContain("bg-white");
  });

  it("uses no fixed light background anywhere in the chat", () => {
    renderInDark();
    const section = screen.getByRole("region", {
      name: "Ask the coach about chest",
    });
    const fixed = [section, ...section.querySelectorAll("*")]
      .flatMap(classesOf)
      .filter((name) => FIXED_BACKGROUND.test(name))
      .filter((name) => name !== GREEN_ACCENT);
    expect(fixed).toEqual([]);
  });
});
