# src

The application code.

- `app/`: the Next.js App Router pages and API routes.
- `components/`: the React components, grouped by feature.
- `lib/`: the logic behind the pages: coach, workout logging, progress, auth, billing, import, export and more. Most of the unit tests sit next to the code they test.
- `data/`: static data, such as the program templates.
- `instrumentation.ts`: the Next.js server hook that writes one JSON line to the function log for every server error, with its route and an error id. The same id is shown to the user on the error screens.

The Prisma client is generated into `src/generated/` by `prisma generate` (it runs after `npm install`) and is not committed.
