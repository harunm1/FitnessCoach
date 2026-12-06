import { weightLabel, type WeightUnit } from "@/lib/units/convert";
import { EMPTY_BAR_KG, EMPTY_BAR_LB } from "./emptyBar";

// The hint in the weight field of the set form (#144): Bodyweight only where the exercise needs no load.
export const UNLOADED = new Set(["body only", "foam roll"]);
// Bands and "other" (the dataset catch-all) and exercise ball (two weighted moves) may or may not be loaded.
export const OPTIONAL_LOAD = new Set(["bands", "other", "exercise ball"]);

export function weightPlaceholder(
  equipment: string | null,
  unit: WeightUnit = "KG",
): string {
  if (equipment === null || UNLOADED.has(equipment)) return "Bodyweight";
  // An empty box on a barbell lift logs the empty bar (#307), so the box says so.
  if (equipment === "barbell") {
    const bar = unit === "LB" ? EMPTY_BAR_LB : EMPTY_BAR_KG;
    return `Empty bar (${bar} ${weightLabel(unit)})`;
  }
  if (OPTIONAL_LOAD.has(equipment)) return `Optional ${weightLabel(unit)}`;
  return `Load in ${weightLabel(unit)}`;
}
