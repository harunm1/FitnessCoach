// What an empty weight box means on a set (#298): the empty bar on a barbell lift, no weight
// where the box says Bodyweight or Optional, and a stop where a load is needed.
import { describe, expect, it } from "vitest";
import { EMPTY_BAR_KG, EMPTY_BAR_LB, emptyLoad } from "./emptyLoad";

describe("emptyLoad", () => {
  it("is the empty bar on a barbell lift, 45 lb or 20 kg", () => {
    expect(emptyLoad("barbell", "LB")).toEqual({
      action: "use",
      weight: String(EMPTY_BAR_LB),
    });
    expect(emptyLoad("barbell", "KG")).toEqual({
      action: "use",
      weight: String(EMPTY_BAR_KG),
    });
  });

  it("reads the equipment without regard to case or spaces", () => {
    expect(emptyLoad(" Barbell ", "KG").action).toBe("use");
  });

  it("is no weight where the box says Bodyweight or Optional", () => {
    for (const equipment of [
      "body only",
      "foam roll",
      "bands",
      "other",
      "exercise ball",
      null,
    ]) {
      expect(emptyLoad(equipment, "KG")).toEqual({ action: "none" });
    }
  });

  it("asks for the load on any other equipment", () => {
    for (const equipment of [
      "dumbbell",
      "cable",
      "machine",
      "kettlebells",
      "e-z curl bar",
      "medicine ball",
    ]) {
      expect(emptyLoad(equipment, "LB")).toEqual({ action: "ask" });
    }
  });
});
