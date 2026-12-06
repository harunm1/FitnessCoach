# src/app

The Next.js App Router: one folder per page, with API routes under `api/`. Pages are server components that call the logic in `src/lib/` and use the components in `src/components/`. A file named `actions.ts` holds the Server Actions for its page, which is how the app writes data.

- `layout.tsx`, `page.tsx` and `globals.css`: the root layout with its fonts, the home page and the global styles.
- `error.tsx`, `global-error.tsx` and `not-found.tsx`: the app-wide error screen, the last-resort one that replaces the layout, and the 404. Route folders with their own `error.tsx` show an error without raw error text and a retry button.
- `favicon.ico`: the site icon.

Signed-in pages: `onboarding/` (the quiz), `session/` (today's workout), `programs/`, `coach/`, `progress/` (with `photos/`, `run/` and `weight/`), `history/`, `import/` and `account/`.

Sign-in pages: `sign-in/`, `sign-up/`, `forgot-password/`, `reset-password/` and `verify-email/`.

API routes are in `api/`. The `*.test.ts` and `*.test.tsx` files next to the pages test them.
