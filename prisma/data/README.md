# prisma/data

The form guidance the seed stores for each exercise: cues to follow and common mistakes to avoid.

- `exercise-cues.json`: curated cues and common mistakes for 30 exercises. Sources are listed in `exercise-cue-sources.md`.
- `exercise-cue-sources.md`: the source checked for each curated exercise.
- `exercise-instructions-snapshot.json`: a copy of the dataset instructions for 113 exercises, kept so the tests do not need the network.
- `exercise-guidance-fallback.json`: short neutral cues we wrote for the five exercises the dataset has no instructions for. Used only while the dataset has none.
- `exercise-guidance-sources.md`: where every kind of guidance comes from, with the dataset commit and licence.
- `exercise-cues.test.ts`: checks that the curated cues are complete and well formed.

Every other exercise gets the dataset's own instructions, stored unchanged. The logic that picks between these sources is in `prisma/exerciseGuidanceData.ts`.
