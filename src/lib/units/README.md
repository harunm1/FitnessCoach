# src/lib/units

The user's choice of display units. Everything stored is in kilograms and kilometres; these helpers convert only at the edges, for typed input and for shown text.

- `convert.ts`: converts weights and distances between kilograms, pounds, kilometres and miles, and formats them for display.
- `input.ts`: reads a unit from a form value.
- `prefs.ts`: loads the units the signed-in user chose.

`bounds.test.ts`, `convert.test.ts`, `input.test.ts` and `prefs.test.ts` are the tests.
