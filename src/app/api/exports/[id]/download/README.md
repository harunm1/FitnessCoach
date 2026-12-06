# src/app/api/exports/[id]/download

`route.ts` is `GET /api/exports/<id>/download`. It finds the export by its id and the signed-in user together, so another user's id answers 404 exactly like an id that does not exist, and redirects to a short-lived storage link. `route.test.ts` tests it. The code behind it is in `src/lib/exports/` and `src/lib/downloads/`.
