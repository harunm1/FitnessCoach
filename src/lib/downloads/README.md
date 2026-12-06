# src/lib/downloads

How the app serves files the user downloads, such as exports and photos.

- `disposition.ts`: builds the `Content-Disposition` header that makes the browser save a file, with a safe file name.
- `respond.ts`: checks the file exists, then redirects to a short-lived storage link (60 seconds), with no-store and no-sniff headers so a copied link soon stops working.

`disposition.test.ts` and `respond.test.ts` are the tests.
