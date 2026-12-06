# src/app/account/data

The "Your data" page at `/account/data`. It lists the user's exports and lets them make a new one: workouts as CSV, coach chat as CSV, or a monthly report as PDF. The page is built fresh on every visit because the list changes with every export.

- `page.tsx`: the page.
- `actions.ts`: `createDataExport`, the Server Action behind the export buttons.

The downloads themselves go through `src/app/api/exports/`. The logic is in `src/lib/exports/`.
