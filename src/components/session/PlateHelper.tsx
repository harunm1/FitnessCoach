// Plates and warm-up for the next set of a barbell lift (#95, D53): a collapsed section under
// the set table that reads the weight in the next set's box, in the unit the user sees. No
// model call; D28's calculator does the arithmetic.
import {
  PLATE_SETUPS,
  isBarbellLift,
  parseBoxWeight,
  plateLoadFor,
  warmupFor,
} from "@/lib/calc/plateLoad";
import type { WeightUnit } from "@/lib/units/convert";

type PlateHelperProps = {
  equipment: string | null;
  unit: WeightUnit;
  weightText: string; // the next set's weight box, in `unit`
};

const unitLabel = (unit: WeightUnit) => (unit === "LB" ? "lb" : "kg");

function LoadLines({ weight, unit }: { weight: number; unit: WeightUnit }) {
  const label = unitLabel(unit);
  const load = plateLoadFor(weight, unit);
  if (load.kind === "below-bar")
    return (
      <p className="m-0">
        That is under the {load.barKg} {label} bar.
      </p>
    );
  if (load.kind === "too-heavy")
    return (
      <p className="m-0">
        Above {load.maxKg} {label} is too heavy to work out.
      </p>
    );
  if (load.kind !== "loaded")
    return (
      <p className="m-0">Type a weight in the next set to see the plates.</p>
    );

  const warmup = warmupFor(weight, unit);
  return (
    <>
      <p className="m-0 font-medium">
        {load.perSide.length === 0
          ? "Each side: no plates, the empty bar"
          : `Each side: ${load.perSide.join(" + ")} ${label}`}
      </p>
      <p className="m-0">
        On a {PLATE_SETUPS[unit].bar} {label} bar.
      </p>
      {load.shortByKg > 0 && (
        <p className="m-0">
          The closest load is {load.loadedKg} {label}, {load.shortByKg} {label}{" "}
          short of {weight} {label}.
        </p>
      )}
      {warmup.length > 0 && (
        <>
          <p className="m-0 mt-1">Warm-up</p>
          <ol className="m-0 grid gap-0.5 pl-5">
            {warmup.map((set) => (
              <li key={set.kg}>
                {set.kg} {label} × {set.reps}
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}

export default function PlateHelper(props: PlateHelperProps) {
  if (!isBarbellLift(props.equipment)) return null;
  const weight = parseBoxWeight(props.weightText);
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-foreground/70">
        Plates and warm-up
      </summary>
      <div className="mt-2 grid gap-1">
        {weight === null ? (
          <p className="m-0">
            Type a weight in the next set to see the plates.
          </p>
        ) : (
          <LoadLines unit={props.unit} weight={weight} />
        )}
      </div>
    </details>
  );
}
