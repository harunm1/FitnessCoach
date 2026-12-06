# tests/helpers

Shared setup for the integration and browser tests.

- `database-url.ts` and `database.ts`: read `TEST_DATABASE_URL` and open a Prisma client on it. They refuse to run unless it is set to a PostgreSQL database whose name ends in `_test`, so a test cannot touch the main database.
- `mail-server.ts`: a test-only SMTP inbox that runs as its own process. The browser tests read verification and reset emails from it.
- `model-stub.ts`: a stand-in for the Groq chat endpoint. The browser tests point the app at it so "Personalize with the coach" runs end to end with no API key.
- `model-stub.test.ts`: checks the stub against the real prompt builder, so a change to the prompt breaks this unit test and not the browser run.
