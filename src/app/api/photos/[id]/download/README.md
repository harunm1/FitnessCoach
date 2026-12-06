# src/app/api/photos/[id]/download

`route.ts` is `GET /api/photos/<id>/download`. It serves one of the signed-in user's own photos as a download, through a short-lived storage link. `route.test.ts` tests it. The code behind it is in `src/lib/photos/` and `src/lib/downloads/`.
