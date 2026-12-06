# scripts

Command-line scripts that sit outside the app. Run them from the repository root with `npx tsx`; the ones that touch a database read the connection string from the local environment file.

- `vercel-build.ts`: the Vercel build command. It checks the environment and database URLs, then runs migrate, seed and `next build`, and stops at the first failure. CI runs the same file.
- `migrate-test.ts`: behind `npm run db:migrate:test`. It applies the migrations to the dedicated test database and never falls back to `DATABASE_URL`.
- `create-admin.ts`: gives an existing, verified account admin access. Needs `--email <address> --confirm`.
- `seed-progress-demo.ts`: fills a demo account with sample workouts so every part of the progress page can be tried.
- `demo-db-peek.ts`: a read-only look at the demo user's latest rows, used in the live demo.
- `demo-plans.ts` and `demo-replies.ts`: refresh the cached demo plans and quick replies in `src/lib/coach/` from real coach runs.

The folders `demo-peek/` and `progress-demo/` hold the helper modules and tests for the demo scripts.
