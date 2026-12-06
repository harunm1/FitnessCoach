# src/app/session/[id]

`page.tsx` is one workout at `/session/<id>`, built on every request. It shows only that workout: its exercise cards and set tables, the pain check-in, the deload banner and the bar with the clock and Finish at the bottom. It also starts the offline set queue. The workout is loaded by id and by the signed-in user. `page.test.tsx` tests it. The components are in `src/components/session/`.
