# src/components/programs

The Programs page, where a user starts a ready-made program.

- `ProgramBuilder.tsx`: pick a template, or build with the coach, which starts from the template closest to the user's quiz answers.
- `ProgramReview.tsx`: the review of an adapted template. Each change is listed with its reason and can be kept, edited (sets and reps) or reverted, and days can move to other weekdays. The server checks everything again on save.
- `ProgramFolders.tsx`: the user's programs as folders, newest first.

`ProgramBuilder.test.tsx`, `ProgramFolders.test.tsx` and `ProgramReview.test.tsx` are the tests. The logic is in `src/lib/programs/`.
