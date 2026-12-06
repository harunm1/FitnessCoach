# tests/integration

Vitest tests that run against a real PostgreSQL database (the one in `TEST_DATABASE_URL`) instead of mocks. Run them with `npm run test:integration`; the settings are in `vitest.integration.config.mts`. Files run one at a time and each removes the rows it creates in its cleanup hooks.

They check the rules that only the database can prove:

- Ownership: a user's history, exports, photos and workouts never reach another user (`history`, `data-export`, `discard-workout`, `photo-kind`, `coach-tools`, `coach-memory`).
- Permissions and accounts: `access`, `auth`, `billing`, `google-auth`, `coach-access` and `demo-users`.
- Logging and plans: `quiz-session`, `quizRunDays`, `run-log`, `body-weight`, `programs`, `import` and `offline-sync`, which checks that an offline set is stored once however often it is replayed.
- The schema itself: `schema-constraints` (one active plan per user, range checks) and `migration-dedupe`, which runs the clean-up migration on duplicate rows inside a transaction that is rolled back.
- The coach's stored call record (`coach-sink`) and the read-only demo peek (`demo-peek`).
