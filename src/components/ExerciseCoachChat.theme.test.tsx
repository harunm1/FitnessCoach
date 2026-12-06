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
// A fixed background class, with or without a variant prefix. Matches "bg-white",
// "hover:bg-[#F5F6F2]" and "bg-neutral-50"; rejects "bg-foreground/10" and "bg-background".
// Tester: https://regex101.com/?regex=%5E(%3F%3A%5Ba-z-%5D%2B%3A)*bg-(white%7C%5C%5B%23%5B0-9a-f%5D%2B%5C%5D%7C(%3F!foreground%7Cbackground%7Cmuted%7Ccard)%5Ba-z%5D%2B-%5Cd%2B)%24&flags=i&testString=hover%3Abg-white%0Abg-neutral-50
const FIXED_BACKGROUND =
  /^(?:[a-z-]+:)*bg-(white|\[#[0-9a-f]+\]|(?!foreground|background|muted|card)[a-z]+-\d+)$/i;

// The theme is applied by CSS, which jsdom does not run, so these tests check the class names
// the chat uses (theme tokens, not fixed colours), not a rendered contrast.
function renderChat() {
  return render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
}

const classesOf = (element: Element) =>
  (element.getAttribute("class") ?? "").split(" ");

describe("ExerciseCoachChat uses theme tokens, not fixed colours", () => {
  it("shows the user's own question on a theme-token bubble with theme text", () => {
    renderChat();
    const bubble = screen.getByText(QUESTION).closest("li");
    expect(bubble).not.toBeNull();
    const classes = classesOf(bubble as Element);
    expect(classes).toContain("bg-foreground/10");
    expect(classes).toContain("text-foreground");
    expect(classes.some((name) => FIXED_BACKGROUND.test(name))).toBe(false);
  });

  it("gives the question box the theme background, not white", () => {
    renderChat();
    const box = screen.getByRole("textbox", {
      name: "Ask a question about chest",
    });
    const classes = classesOf(box);
    expect(classes).toContain("bg-background");
    expect(classes).toContain("text-foreground");
    expect(classes).not.toContain("bg-white");
  });

  it("the background pattern catches prefixed, upper-case and palette classes", () => {
    for (const bad of ["hover:bg-white", "bg-[#F5F6F2]", "bg-neutral-50"]) {
      expect(FIXED_BACKGROUND.test(bad)).toBe(true);
    }
    for (const fine of ["bg-foreground/10", "bg-background", "bg-muted"]) {
      expect(FIXED_BACKGROUND.test(fine)).toBe(false);
    }
  });

  it("uses no fixed light background anywhere in the chat", () => {
    renderChat();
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
