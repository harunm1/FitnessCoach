# tests

The tests that need more than one module or a running system. Small unit tests are not here: they sit next to the code they test, as `*.test.ts` files in `src/`, `prisma/`, `scripts/` and `eval/`, and run with `npm test`.

- `integration/`: tests against a real PostgreSQL database. Run with `npm run test:integration`.
- `e2e/`: Playwright browser tests. Run with `npm run test:e2e`.
- `helpers/`: the shared test setup: database access, a test mail server and a stand-in for the model provider.
- `fixtures/`: a sample file for the import tests.

Both kinds need the test database named by `TEST_DATABASE_URL`; `npm run db:migrate:test` builds it from the migrations. CI runs all three suites on every push. The Architecture document describes the approach under "Testing".
