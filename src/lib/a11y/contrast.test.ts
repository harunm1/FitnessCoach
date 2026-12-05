// WCAG 2.2 contrast between two colours, and a text colour drawn at an opacity over a
// background, as Tailwind's text-foreground/60 is (#228).
import { describe, expect, it } from "vitest";
import { blend, contrastRatio } from "./contrast";

const BLACK = "#000000";
const WHITE = "#ffffff";
const MAX_RATIO = 21;
const SAME_RATIO = 1;
const HALF = 0.5;
const GREY_FROM_BLEND = "#808080";
const MID_GREY = "#777777";
const MID_GREY_ON_WHITE = 4.48;
const TWO_PLACES = 2;

describe("contrastRatio", () => {
  it("is 21 for black on white and 1 for a colour on itself", () => {
    expect(contrastRatio(BLACK, WHITE)).toBeCloseTo(MAX_RATIO, TWO_PLACES);
    expect(contrastRatio(WHITE, WHITE)).toBeCloseTo(SAME_RATIO, TWO_PLACES);
  });

  it("matches the WCAG value for #777 on white (just under 4.5)", () => {
    expect(contrastRatio(MID_GREY, WHITE)).toBeCloseTo(
      MID_GREY_ON_WHITE,
      TWO_PLACES,
    );
  });

  it("does not depend on the order of the two colours", () => {
    expect(contrastRatio(WHITE, MID_GREY)).toBe(contrastRatio(MID_GREY, WHITE));
  });
});

describe("blend", () => {
  it("mixes a colour at an opacity over a background", () => {
    expect(blend(BLACK, HALF, WHITE)).toBe(GREY_FROM_BLEND);
    expect(blend(BLACK, 1, WHITE)).toBe(BLACK);
    expect(blend(BLACK, 0, WHITE)).toBe(WHITE);
  });
});
