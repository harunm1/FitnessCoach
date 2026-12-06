// @vitest-environment jsdom
// The per-exercise "Ask the coach" on the workout page (D66): a button that opens the existing
// exercise chat under the exercise, with that exercise and its muscle as context.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/ExerciseCoachChat", () => ({
  default: ({ exerciseId, muscle }: { exerciseId: string; muscle: string }) => (
    <p>chat for {`${exerciseId}/${muscle}`}</p>
  ),
}));
import ExerciseCoachInline from "./ExerciseCoachInline";

afterEach(cleanup);

function renderInline() {
  render(
    <ExerciseCoachInline
      exerciseId="bench"
      exerciseName="Bench Press"
      muscle="chest"
    />,
  );
  return screen.getByRole("button", {
    name: "Ask the coach about Bench Press",
  });
}

describe("ExerciseCoachInline", () => {
  it("starts closed with a button named for the exercise", () => {
    const button = renderInline();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(button.textContent).toBe("Ask the coach");
    expect(screen.queryByText(/chat for/)).toBeNull();
  });

  it("opens the existing chat with this exercise and its muscle", () => {
    const button = renderInline();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("chat for bench/chest")).toBeTruthy();
    expect(
      screen.getByRole("group", { name: "Coach chat for Bench Press" }),
    ).toBeTruthy();
  });

  it("keeps the chat, and so the answers and the typed text, when it is closed", () => {
    const button = renderInline();
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    const panel = screen.getByText("chat for bench/chest").parentElement;
    expect(panel?.hidden).toBe(true);
    fireEvent.click(button);
    expect(panel?.hidden).toBe(false);
  });

  it("keeps the tap target at least 44 px", () => {
    expect(renderInline().className).toContain("min-h-11");
  });
});
