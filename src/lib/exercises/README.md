# src/lib/exercises

How the exercise library is presented to users.

- `guidance.ts`: the form guidance for an exercise in two tiers: curated cues and common mistakes where they exist (`prisma/data/exercise-cues.json`), and otherwise the dataset's own instructions.
- `displayNames.ts`: names shown where the dataset's name misleads. The exercise id never changes, so plans, logs and history keep pointing at the same row.
- `videoLink.ts`: the "How-to videos" YouTube search link for an exercise, built from its name, the chat replies to a video request, and the removal of web addresses from the exercise chat's model replies (D55). No model writes a video address.
- `starterPlanIds.ts`: every exercise a starter plan or program template can show a user, found by running the plan builder.
- `visibility.ts`: the two filters every exercise read uses (D65): `SHARED_EXERCISES` for plans, the coach and the body map, and `sharedOrOwn(userId)` where the user picks, logs or matches an exercise. `visibility.reads.test.ts` fails if a read names neither.

The `.test.ts` files test the guidance, the starter guidance, the demo plan names and the video link.
