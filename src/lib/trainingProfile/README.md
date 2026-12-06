# src/lib/trainingProfile

The training profile: what the app knows about how a user trains, worked out from their finished workouts, imported or live. It is computed on read and never stored.

- `load.ts`: the only file that reads the database. It reads start times for every finished workout and set rows only for the last 8 weeks.
- `windows.ts`: the look-back windows, shared by the loader and the derivation so a query reads exactly the rows the derivation uses.
- `derive.ts`: puts the profile together. Pure code.
- `schedule.ts`: when and how often the user trains, from workout start times.
- `experience.ts`: the experience level a history shows.
- `workingWeights.ts`: what the user can lift now: per exercise, the set of the last 8 weeks with the highest estimated one-rep max. It is always a weight the user lifted.
- `prefill.ts`: the quiz's starting answers for experience and equipment, which the user can change; a saved answer is never lowered.
- `summary.ts`: how the profile reads to the user (a line on Progress) and to the coach (a few short lines, never rows).
- `types.ts`: the plain data shapes. `fixtures.ts` is invented training history for the tests.

The `.test.ts` files test each module with logic.
