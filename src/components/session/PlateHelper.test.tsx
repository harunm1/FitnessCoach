// @vitest-environment jsdom
// The plate and warm-up helper (#95, D53): barbell exercises only, in the user's unit, from the
// weight in the next set's box.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import PlateHelper from "./PlateHelper";

afterEach(cleanup);

describe("PlateHelper", () => {
  it("shows nothing for an exercise that is not a barbell lift", () => {
    const { container } = render(
      <PlateHelper equipment="dumbbell" unit="LB" weightText="50" />,
    );
    expect(container.innerHTML).toBe("");
    render(<PlateHelper equipment={null} unit="LB" weightText="50" />);
    expect(screen.queryByText("Plates and warm-up")).toBeNull();
  });

  it("names the pound plates for each side and the bar", () => {
    render(<PlateHelper equipment="barbell" unit="LB" weightText="225" />);
    expect(screen.getByText("Plates and warm-up")).toBeTruthy();
    expect(screen.getByText("Each side: 45 + 45 lb")).toBeTruthy();
    expect(screen.getByText("On a 45 lb bar.")).toBeTruthy();
  });

  it("names kilogram plates when the unit is kilograms", () => {
    render(<PlateHelper equipment="Barbell" unit="KG" weightText="100" />);
    expect(screen.getByText("Each side: 25 + 15 kg")).toBeTruthy();
    expect(screen.getByText("On a 20 kg bar.")).toBeTruthy();
  });

  it("lists the warm-up sets in the same unit", () => {
    render(<PlateHelper equipment="barbell" unit="LB" weightText="225" />);
    const items = screen
      .getAllByRole("listitem")
      .map((item) => item.textContent);
    expect(items).toEqual([
      "45 lb × 5",
      "90 lb × 5",
      "135 lb × 3",
      "180 lb × 2",
    ]);
  });

  it("says the empty bar when no plates are needed", () => {
    render(<PlateHelper equipment="barbell" unit="LB" weightText="45" />);
    expect(
      screen.getByText("Each side: no plates, the empty bar"),
    ).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
  });

  it("gives the closest load and the shortfall when the plates cannot make it", () => {
    render(<PlateHelper equipment="barbell" unit="LB" weightText="226" />);
    expect(screen.getByText("Each side: 45 + 45 lb")).toBeTruthy();
    expect(
      screen.getByText("The closest load is 225 lb, 1 lb short of 226 lb."),
    ).toBeTruthy();
  });

  it("asks for a weight when the box is empty or not a number", () => {
    render(<PlateHelper equipment="barbell" unit="LB" weightText="" />);
    expect(
      screen.getByText("Type a weight in the next set to see the plates."),
    ).toBeTruthy();
  });

  it("explains a weight under the bar and one too heavy to work out", () => {
    render(<PlateHelper equipment="barbell" unit="LB" weightText="30" />);
    expect(screen.getByText("That is under the 45 lb bar.")).toBeTruthy();
    cleanup();
    render(<PlateHelper equipment="barbell" unit="KG" weightText="1200" />);
    expect(
      screen.getByText("Above 1000 kg is too heavy to work out."),
    ).toBeTruthy();
  });
});
