// The empty bar, once logged, reads as 45 lb or 20 kg in the set row (#298).
import { describe, expect, it } from "vitest";
import { formatWeight, fromKg, toKg } from "@/lib/units/convert";
import { EMPTY_BAR_KG, EMPTY_BAR_LB } from "./emptyLoad";

describe("the logged empty bar", () => {
  it("reads 45 lb after a round trip through kilograms", () => {
    const stored = toKg(EMPTY_BAR_LB, "LB");
    expect(fromKg(stored, "LB")).toBe(EMPTY_BAR_LB);
    expect(formatWeight(stored, "LB")).toBe("45 lb");
  });

  it("reads 20 kg", () => {
    expect(formatWeight(EMPTY_BAR_KG, "KG")).toBe("20 kg");
  });
});
