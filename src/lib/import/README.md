# src/lib/import

Importing workouts from a Hevy CSV export. It runs in code with no model call; `docs/IMPORT_FORMATS.md` describes the columns and rules.

- `csv.ts`: a small CSV reader that handles quotes, line breaks inside quotes, CRLF and a byte order mark.
- `hevy.ts`: reads the CSV into workouts and sets. One bad row refuses the whole file.
- `hevyDate.ts`: reads the start and end times. The file has no time zone, so they are read in the app's zone.
- `match.ts`, `matchKey.ts` and `aliases.ts`: match each exercise name to the library, ignoring case, hyphens, spacing and plurals, then Hevy's "Name (Equipment)" form, then a short list of known aliases.
- `save.ts`: saves the workouts as finished workouts owned by the user, marked as imported and keeping their original times. A key per workout means uploading the same file twice adds nothing.
- `report.ts`: what an import left out and why, so the result panel can name the skipped items, and the titles it kept as the user's own exercises.
- `ownExercises.ts`: a title that matches no library exercise and that the user did not map becomes their own exercise, so its sets are saved instead of dropped (D65, #281). Only that user sees the row: `src/lib/exercises/visibility.ts`.

Each module has a `.test.ts` beside it.
