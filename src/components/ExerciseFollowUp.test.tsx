// @vitest-environment jsdom
// #60, D58: the body-map follow-up asks one question at a time, by buttons only.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ExerciseFollowUp from "./ExerciseFollowUp";

afterEach(cleanup);

const noop = () => {};

const hiddenValue = (container: HTMLElement, name: string) =>
  container
    .querySelector(`input[type="hidden"][name="${name}"]`)
    ?.getAttribute("value");

describe("ExerciseFollowUp", () => {
  it("starts with where the set was felt, as buttons, and no text box", () => {
    render(<ExerciseFollowUp formAction={noop} isPending={false} />);
    expect(screen.getByText("Where did you feel it?")).toBeTruthy();
    expect(screen.getByRole("button", { name: "A joint" })).toBeTruthy();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("asks the next question after each tap and carries the answers to the last", () => {
    const { container } = render(
      <ExerciseFollowUp formAction={noop} isPending={false} />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "The muscle it works" }),
    );
    expect(screen.getByText("At which point in the rep?")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Bottom" }));
    fireEvent.click(screen.getByRole("button", { name: "Heavier" }));
    expect(screen.getByText("How did it feel?")).toBeTruthy();
    expect(hiddenValue(container, "followUp_where")).toBe("target");
    expect(hiddenValue(container, "followUp_when")).toBe("bottom");
    expect(hiddenValue(container, "followUp_weight")).toBe("heavier");
    const tooHard = screen.getByRole("button", { name: "Too hard" });
    expect(tooHard.getAttribute("type")).toBe("submit");
    expect(tooHard.getAttribute("name")).toBe("followUp_feel");
    expect(tooHard.getAttribute("value")).toBe("too_hard");
  });

  it("offers Swap this exercise at every step, as a submit", () => {
    render(<ExerciseFollowUp formAction={noop} isPending={false} />);
    const swap = screen.getByRole("button", { name: "Swap this exercise" });
    expect(swap.getAttribute("type")).toBe("submit");
    expect(swap.getAttribute("name")).toBe("followUp_swap");
    fireEvent.click(screen.getByRole("button", { name: "A joint" }));
    expect(
      screen.getByRole("button", { name: "Swap this exercise" }),
    ).toBeTruthy();
  });

  it("starts over from the first question", () => {
    render(<ExerciseFollowUp formAction={noop} isPending={false} />);
    fireEvent.click(screen.getByRole("button", { name: "A joint" }));
    fireEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(screen.getByText("Where did you feel it?")).toBeTruthy();
  });

  it("disables the answers while the coach is answering", () => {
    render(<ExerciseFollowUp formAction={noop} isPending />);
    expect(
      (screen.getByRole("button", { name: "A joint" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
