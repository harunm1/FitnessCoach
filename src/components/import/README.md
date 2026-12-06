# src/components/import

The import page for Hevy workout files.

- `ImportForm.tsx`: choosing and uploading the CSV file.
- `ImportPreview.tsx`: the two panels shown after upload: what the file would add, with a menu for each exercise that needs mapping, and what is left out and why.

`ImportPreview.test.tsx` is the test. The import logic is in `src/lib/import/`.
