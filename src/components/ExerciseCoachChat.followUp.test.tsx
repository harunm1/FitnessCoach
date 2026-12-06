// @vitest-environment jsdom
// #60, D58: the exercise coach panel opens with the follow-up questions, and the typed
// question box stays available below them.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/session/bodyMapActions", () => ({ askExerciseCoach: vi.fn() }));
import ExerciseCoachChat from "./ExerciseCoachChat";

afterEach(cleanup);

describe("ExerciseCoachChat follow-up", () => {
  it("asks where the set was felt, with the question box still there", () => {
    render(<ExerciseCoachChat exerciseId="bench" muscle="chest" />);
    expect(screen.getByText("Where did you feel it?")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Swap this exercise" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("textbox", { name: /ask a question about chest/i }),
    ).toBeTruthy();
  });
});
