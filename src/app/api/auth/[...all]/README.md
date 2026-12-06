# src/app/api/auth/[...all]

`route.ts` passes every request under `/api/auth/` to Better Auth, which handles sign-in, sign-up, email verification, password reset and Google sign-in. The auth instance is created on first use by `src/lib/auth.ts`.
