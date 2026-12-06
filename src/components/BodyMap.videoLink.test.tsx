// @vitest-environment jsdom
// #173, D55: the opened exercise in Explore by muscle shows its "How-to videos" link.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { BodyMapExercise } from "@/lib/body-map/muscles";
import { exerciseVideoSearchUrl } from "@/lib/exercises/videoLink";

vi.mock("@/components/ExerciseCoachChat", () => ({
  default: () => <div data-testid="coach-chat" />,
}));
import BodyMap from "./BodyMap";

const exercises: BodyMapExercise[] = [
  {
    id: "bench",
    name: "Bench Press",
    primaryMuscles: ["chest"],
    secondaryMuscles: ["triceps"],
    equipment: "barbell",
    instructions: ["Lower the bar to your chest."],
  },
];

afterEach(cleanup);

describe("BodyMap how-to video link", () => {
  it("links the opened exercise to its video search", () => {
    render(<BodyMap exercises={exercises} />);
    expect(screen.queryByText("How-to videos")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Chest" }));
    const link = screen.getByText("How-to videos").closest("a");
    expect(link?.getAttribute("href")).toBe(
      exerciseVideoSearchUrl("Bench Press"),
    );
  });
});
