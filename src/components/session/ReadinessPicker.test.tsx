// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ReadinessPicker from "./ReadinessPicker";

afterEach(cleanup);

describe("ReadinessPicker", () => {
  it("offers feeling fine first and checked, then the three levels", () => {
    render(<ReadinessPicker />);
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual([
      "",
      "TIRED",
      "SORE",
      "SHORT_ON_TIME",
    ]);
    expect((radios[0] as HTMLInputElement).checked).toBe(true);
    expect(
      radios.every((r) => (r as HTMLInputElement).name === "readiness"),
    ).toBe(true);
  });

  it("is a labelled group", () => {
    render(<ReadinessPicker />);
    expect(
      screen.getByRole("group", { name: /how are you feeling today/i }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Short on time")).toBeTruthy();
  });
});
