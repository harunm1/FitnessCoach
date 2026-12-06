# src/app/progress/photos

The photo gallery at `/progress/photos`, for progress and form photos.

- `page.tsx`: the gallery, with the upload form and the viewer. Photos are shown through short-lived signed links.
- `actions.ts`: `uploadProgressPhoto` and `deleteProgressPhoto`. An upload is checked, resized and stripped of its metadata before it is stored.

`actions.test.ts` and `page.test.tsx` are the tests. The logic is in `src/lib/photos/` and the components are in `src/components/photos/`.
