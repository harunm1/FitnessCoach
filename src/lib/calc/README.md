# src/lib/calc

`plates.ts` is the plate and warm-up calculator: given a target barbell weight it works out which plates go on each side and a warm-up ramp. It is pure code in kilograms with no model call, and all sums run in hundredths of a kilogram so 1.25 kg plates add up without floating-point drift. `plates.test.ts` tests it.

`plateLoad.ts` runs the same calculator in the user's unit for the session screen (D53): pounds on a 45 lb bar with 45, 35, 25, 10, 5 and 2.5 lb plates, kilograms with the set above. It also reads the weight box's text the way the forms do. `plateLoad.test.ts` tests it.
