# src/lib/exports

The data exports a user can download: their workouts as CSV, their coach chat as CSV, and the monthly report as a PDF (`src/lib/report/`).

- `names.ts`: the three kinds of export, with the same values as the database enum.
- `limits.ts`: how many exports are kept per user (the newest 20) and how many may be made per hour.
- `load.ts`: reads every set the user logged, oldest first, and their coach messages. It reads one more than a file holds so the caller can refuse instead of silently cutting the oldest, and it only reads the user's own rows.
- `rows.ts`: turns the sets and messages into the rows of each CSV.
- `csv.ts`: writes CSV with RFC 4180 quoting and a guard against spreadsheet formulas.
- `create.ts`: makes an export, stores the file and records it.

`create.test.ts`, `csv.test.ts`, `names.test.ts` and `rows.test.ts` are the tests. `tests/integration/data-export.test.ts` proves one user can never download another's export. The downloads go through `src/lib/downloads/`.
