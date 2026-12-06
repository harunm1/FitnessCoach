# src/lib/exercises

How the exercise library is presented to users.

- `guidance.ts`: the form guidance for an exercise in two tiers: curated cues and common mistakes where they exist (`prisma/data/exercise-cues.json`), and otherwise the dataset's own instructions.
- `displayNames.ts`: names shown where the dataset's name misleads. The exercise id never changes, so plans, logs and history keep pointing at the same row.
- `starterPlanIds.ts`: every exercise a starter plan or program template can show a user, found by running the plan builder.

The `.test.ts` files test the guidance, the starter guidance and the demo plan names.
