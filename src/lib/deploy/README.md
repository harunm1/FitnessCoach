# src/lib/deploy

`release.ts` holds the rules for hosted builds: which database URL the Prisma CLI uses, which steps a Vercel build runs (migrate, seed, build), and the checks that run first. `scripts/vercel-build.ts` runs these steps, and CI runs that script on an empty database. `release.test.ts` tests the rules. The Architecture document records the hosting choice under "Decisions".
