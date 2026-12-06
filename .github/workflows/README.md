# .github/workflows

`ci.yml` is the only workflow. It runs on every push to `main` and on every pull request, in one job called `check` on Ubuntu with a Postgres 16 service container.

The steps mirror the npm scripts, in this order:

- `npm ci`, then `npm run db:migrate:test` to build the test database from empty.
- `npm run format:check`, `npm run lint` and `npm run typecheck`.
- `npm test` for the unit tests and `npm run test:integration` for the tests that use the database.
- `scripts/vercel-build.ts` against a second, empty database, which is the same build script Vercel runs (migrate, seed, `next build`).
- `npm run test:e2e`, the Playwright browser tests. On failure the `test-results/` folder is uploaded as an artifact for three days.

The database URLs in the file point at the throwaway service container and hold no real keys or passwords.
