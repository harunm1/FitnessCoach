import type { WeightUnit } from "@/lib/units/convert";
import { EMPTY_BAR_KG, EMPTY_BAR_LB } from "./emptyBar";
import { OPTIONAL_LOAD, UNLOADED } from "./weightPlaceholder";

// What an empty weight box means when a set is ticked (#298, Nabeegh's decision of 6 Dec):
// on a barbell lift it is the empty bar, 45 lb or 20 kg; where the box says Bodyweight or
// Optional it is no weight; for any other equipment a load is needed, so the tick is refused.
export { EMPTY_BAR_KG, EMPTY_BAR_LB };

export type EmptyLoad =
  | { action: "use"; weight: string } // the box's value, in the user's unit
  | { action: "none" } // log no weight
  | { action: "ask" }; // block the tick and ask for the load

export function emptyLoad(
  equipment: string | null,
  unit: WeightUnit,
): EmptyLoad {
  const kind = equipment?.trim().toLowerCase() ?? null;
  if (kind === "barbell") {
    return {
      action: "use",
      weight: String(unit === "LB" ? EMPTY_BAR_LB : EMPTY_BAR_KG),
    };
  }
  if (kind === null || UNLOADED.has(kind) || OPTIONAL_LOAD.has(kind)) {
    return { action: "none" };
  }
  return { action: "ask" };
}
