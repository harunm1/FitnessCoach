# src/lib/photos

Progress and form photos, from the camera or a file to the stored image. The Architecture document lists file processing under "Advanced features".

- `shrink.ts`: makes a photo small enough to upload, in the browser, before it is sent.
- `camera.ts`: takes a photo with the device camera. The browser parts sit behind small interfaces so they can be tested.
- `limits.ts`: the size limits shared by the browser and the server: uploads stay under 4 MB, and the server resizes to 1600 px.
- `process.ts`: on the server, resizes the image and drops its metadata, including the GPS location.
- `kind.ts`: which kind of photo a form sent (progress or form) and which exercise a form photo is for.
- `label.ts`: the label shown on a photo, from its date and the weight logged then.
- `gallery.ts`: how long a viewing link works, short enough that a copied link soon stops working.
- `avatar.ts`: where profile photos are stored. Only keys that belong to the user are ever signed, edited or deleted.

The `.test.ts` files test each module except `limits.ts`.
