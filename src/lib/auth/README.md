# src/lib/auth

Sign-in, accounts and access tiers, built on Better Auth. The Architecture document lists authentication and authorization under "Advanced features"; `docs/ACCOUNTS.md` has the details.

- `core.ts`: builds the Better Auth instance with the Prisma adapter and the email hooks. `config.ts` reads the settings it needs and `email.ts` sends the mail with nodemailer.
- `google.ts` and `google-messages.ts`: optional Google sign-in. It is on only when both Google values are set; the messages file holds the error texts the sign-in page shows.
- `client.ts`: the browser-side auth client.
- `session.ts`: `getVerifiedUser` and `requireUser` read the signed-in, email-verified user on the server.
- `access-policy.ts` and `access.ts`: what each tier may do. The four tiers are FREE, TRIAL, PRO and ADMIN, and a trial lasts 7 days. `requireTier` and `requirePermission` guard actions and routes; `requirePageAccess` guards pages. `tier.ts` names the tiers allowed to use the coach and to get plans.
- `trial.ts`: starts a trial for a user. `admin.ts`: gives admin access, used only by `scripts/create-admin.ts`.
- `plan-rate-limit.ts`: the minimum wait between two plan requests to the coach.
- `validation.ts`: the email, password and display-name rules.

The `.test.ts` files test the access rules, tiers, configuration, Google settings, sessions and the rate limit.
