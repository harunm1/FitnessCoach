# src/lib/history

The logic behind the workout history pages.

- `load.ts`: the only file here that talks to the database. Every query filters on the signed-in user's id, so another user's workout or exercise reads as missing.
- `types.ts`: the plain data the pages receive, so pages and components never touch the database.
- `view.ts`: pure helpers for names, lengths, set labels and the best set.
- `chart.ts`: the numbers behind the exercise history chart: one point per workout and an axis with round tick values. The chart component only places them.
- `params.ts`: reads the pages' link values. Anything unexpected becomes the first page or a 404, never a server error.

`chart.test.ts`, `load.test.ts`, `params.test.ts` and `view.test.ts` are the tests.
