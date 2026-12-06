# src/lib/report

The monthly report: a PDF summary of one month of training, one of the data exports.

- `month.ts`: month keys such as `2026-11`, meaning the Toronto calendar month.
- `load.ts`: reads the month's sets for one user.
- `summary.ts`: works out what the report says from those sets. Pure, with no database.
- `pdf.ts`: lays the summary out as a PDF.

`month.test.ts`, `summary.test.ts` and `pdf.test.ts` are the tests. The export itself is in `src/lib/exports/`.
