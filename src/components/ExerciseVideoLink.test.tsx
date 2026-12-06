import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ExerciseVideoLink from "./ExerciseVideoLink";

describe("ExerciseVideoLink", () => {
  it("links to a YouTube search for the exercise, in a new tab", () => {
    const markup = renderToStaticMarkup(
      <ExerciseVideoLink exerciseName="Barbell Squat" />,
    );

    expect(markup).toContain(
      'href="https://www.youtube.com/results?search_query=Barbell%20Squat%20exercise%20form"',
    );
    expect(markup).toContain('target="_blank"');
    expect(markup).toContain('rel="noopener noreferrer"');
    expect(markup).toContain("How-to videos");
  });

  it("says where the link goes for a screen reader", () => {
    const markup = renderToStaticMarkup(
      <ExerciseVideoLink exerciseName="Push-Up" />,
    );

    expect(markup).toContain(
      'aria-label="How-to videos for Push-Up: YouTube search, opens in a new tab"',
    );
  });
});
