# src/lib

The logic behind the pages. Components and routes stay thin and call into these modules. Most folders keep the pure logic apart from the code that reads the database, so the logic is tested without one, and the unit tests sit next to the code as `*.test.ts`.

By feature:

- `coach/`: the AI coach, its safety rules and its model providers.
- `programs/` and `plans/`: ready-made programs and scheduled deload weeks.
- `workout/`, `offline/` and `alerts/`: logging a workout, the offline set queue and the rest alert.
- `progress/`, `history/`, `trainingProfile/` and `body-map/`: progress, workout history, the profile derived from them and the body map.
- `import/`, `exports/`, `report/` and `downloads/`: importing a Hevy CSV, exporting data and the monthly report, and serving downloads.
- `photos/` and `storage/`: progress and form photos, and where files are stored.
- `onboarding/` and `exercises/`: the quiz and how the exercise library is presented.

Accounts and platform:

- `auth/` and `billing/`: sign-in, access tiers and Stripe billing.
- `deploy/` and `errors/`: release rules for hosted builds and the server error log line.
- `units/`, `format/`, `calc/` and `a11y/`: unit conversion, local time, the plate calculator and contrast checks.

Files in this folder:

- `prisma.ts`: the one Prisma client for the whole app.
- `auth.ts`: creates the auth instance on first use, so a build that only collects routes needs no database.
- `utils.ts`: re-exports `cn`, the class-name helper that the shadcn components use.
