# src/app/import

The import page at `/import`, for bringing in workout history from another app. Today that is a Hevy CSV export.

- `page.tsx`: the page, with the upload form and the preview panels.
- `actions.ts`: `importWorkouts`, the Server Action that checks the file, matches exercise names to the library and saves the workouts. Uploading the same file twice adds nothing.

`actions.test.ts` and `page.test.tsx` are the tests. The parsing is in `src/lib/import/` and the components are in `src/components/import/`.
