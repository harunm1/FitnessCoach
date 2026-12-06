# prisma

The database layer: the data model, the migrations that build it, and the seed.

- `schema.prisma`: the data model (23 models) for Prisma 7 and PostgreSQL. Change it, then run `npx prisma migrate dev --name <change>` and commit the schema and the new migration folder together. The client is generated into `src/generated/prisma`.
- `migrations/`: the SQL migrations, applied in date order. See its own README.
- `seed.ts`: loads the exercise library from the free-exercise-db dataset (public domain) and, locally, the demo logins. Safe to run again. Run it with `npx prisma db seed` (`npm run db:seed`).
- `demo-users.ts`: the four demo accounts, one per tier (free, trial, pro, admin). `demo-users.test.ts` tests it.
- `exerciseCueData.ts` and `exerciseGuidanceData.ts`: choose what form guidance the seed stores for each exercise: the curated cues when there are any, otherwise the dataset's instructions, otherwise a short fallback.
- `data/`: the cue and guidance data those two files read, with the sources.

`prisma.config.ts` in the repository root points the Prisma CLI at this folder and names the seed command. The Architecture document records the choice of PostgreSQL with Prisma under "Decisions".
