# src/lib/calc

`plates.ts` is the plate and warm-up calculator: given a target barbell weight it works out which plates go on each side and a warm-up ramp. It is pure code in kilograms with no model call, and all sums run in hundredths of a kilogram so 1.25 kg plates add up without floating-point drift. `plates.test.ts` tests it.
