// @vitest-environment jsdom
// The coaching style picker (#80, D57).
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { setPersona } = vi.hoisted(() => ({ setPersona: vi.fn() }));
vi.mock("./persona-action", () => ({ setPersona }));
import PersonaPicker from "./PersonaPicker";

beforeEach(() => {
  setPersona.mockReset().mockResolvedValue({ status: "saved" });
});
afterEach(cleanup);

describe("PersonaPicker", () => {
  it("offers every style with the current one selected", () => {
    render(<PersonaPicker current="SUPPORTIVE" />);
    const select = screen.getByLabelText("Coaching style");
    expect(select).toHaveProperty("value", "SUPPORTIVE");
    expect(screen.getAllByRole("option")).toHaveLength(4);
    // His names for the styles (6 Dec 15:28).
    for (const name of [
      "Technical coach (default): calm and precise",
      "Supportive coach: empathetic and encouraging",
      "Direct coach: brief, no padding",
      "Drill sergeant (opt-in): firm and demanding, never insulting",
    ]) {
      expect(screen.getByRole("option", { name })).toBeTruthy();
    }
  });

  it("saves the style that is picked", async () => {
    render(<PersonaPicker current="TECHNICAL" />);
    fireEvent.change(screen.getByLabelText("Coaching style"), {
      target: { value: "DIRECT" },
    });
    expect(setPersona).toHaveBeenCalledWith("DIRECT");
    expect(
      await screen.findByText("Saved. Your next reply uses this style."),
    ).toBeTruthy();
  });

  it("says what the style changes and what it does not", () => {
    render(<PersonaPicker current="TECHNICAL" />);
    expect(
      screen.getByText(/changes how the coach words its replies/i),
    ).toBeTruthy();
    expect(screen.getByText(/safety rules stay the same/i)).toBeTruthy();
  });

  it("shows the error when saving fails", async () => {
    setPersona.mockResolvedValue({ status: "error", message: "Nope." });
    render(<PersonaPicker current="TECHNICAL" />);
    fireEvent.change(screen.getByLabelText("Coaching style"), {
      target: { value: "STRICT" },
    });
    expect((await screen.findByRole("alert")).textContent).toBe("Nope.");
  });

  it("puts the previous style back when saving fails", async () => {
    setPersona.mockResolvedValue({ status: "error", message: "Nope." });
    render(<PersonaPicker current="SUPPORTIVE" />);
    const select = screen.getByLabelText("Coaching style");
    fireEvent.change(select, { target: { value: "STRICT" } });
    await screen.findByRole("alert");
    expect(select).toHaveProperty("value", "SUPPORTIVE");
  });

  it("puts the previous style back and says so when the action throws", async () => {
    setPersona.mockRejectedValue(new Error("network"));
    render(<PersonaPicker current="DIRECT" />);
    const select = screen.getByLabelText("Coaching style");
    fireEvent.change(select, { target: { value: "STRICT" } });
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /could not be saved/i,
    );
    expect(select).toHaveProperty("value", "DIRECT");
  });
});
