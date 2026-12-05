# FitnessCoach: project notes (working README until 5 December)

The final report is the root [README.md](../README.md). This file keeps the setup, deploy and status notes the team used before it; the status section is dated 10 November.

A web app that turns a short quiz into a weekly gym, running or hybrid plan the user can trust, with an AI coach that explains each exercise and answers questions about the user's own plan.

Team project for ECE1724 Advanced Web Development, University of Toronto, Fall 2026.

Presentation (Google Slides): https://docs.google.com/presentation/d/1qStAGGqVM_kv_KNh8ksFTns8zuOtFmZUXxy1Mu5-WK8/edit

## Status

As of 10 November 2026, checked against `main`, the open pull requests and the project board.

**Merged on main.** The proposal (#13). The Next.js skeleton, the Prisma schema for strength and running, the seeded exercise library and CI, which replays recorded coach replies. The coach's plan generation with the verifier, Groq-to-Gemini fallback, rule-based running and hybrid weeks, saving a week as the active plan, per-call logging in code (the table that stores it, #52, is not built), and guardrails for pain, diagnosis and off-topic requests (#48). Sign-in, access tiers and Stripe test mode (#67, #68), and the session screen, body map and signed-in quiz and sessions (#39, #70, #83).

**In review (open pull requests).** Coach chat (#53), streamed replies (#56), the deployed preview (#61), the strength-only starter plan (#73), the root error state (#74), shadcn/ui (#77), query indexes (#78), integration tests for the core path (#81), guardrail false positives (#100), the progress streak and muscle logic (#82), the eval repeat runner (#87), the "Why this plan" panel (#88), quiz run days (#97), model-call record fields (#98) and demo mode with cached coach plans (#99). Drafts: schema constraints (#89) and the coach chat screen (#96).

**Next (board columns Ready and In progress).** Ready: the curated exercise library (#8), logging and chat that survive a dropped connection (#42), the coach-call table (#52), "Personalize with the coach" (#58) and the body-map follow-up questions (#60). In progress: progress and photos (#16), the hybrid week (#46), the per-user coach limit (#51), the chat screen (#63), an RPE target per exercise (#65), integration tests for the core path (#79) and quiz run days (#85). Core path working end to end by Sunday 15 November; demo-feature freeze Monday 23 November; final report Sunday 6 December.

Architecture and decisions: [docs/ARCHITECTURE.md](ARCHITECTURE.md). Plan and dates: [docs/PLAN.md](PLAN.md). Research behind the choices: [docs/RESEARCH.md](RESEARCH.md). Coach evaluation, Groq against Gemini: [docs/COACH_EVAL.md](COACH_EVAL.md). Meeting notes: [docs/meetings/](meetings/). Design reviews: [docs/design-reviews/](design-reviews/). Paper notes, one per paper we cite: [docs/papers/](papers/README.md).

## Who does what

| Area                                                     | Owner    | Issue |
| -------------------------------------------------------- | -------- | ----- |
| Foundation: schema, seed, CI (done)                      | Nabeegh  | #2    |
| AI coach, including running plans                        | Nabeegh  | #11   |
| Quiz, body map, today's session (done)                   | Mohammad | #15   |
| Exercise library (curated, with cues)                    | Mohammad | #8    |
| Progress and photos (cloud upload and download)          | Farnaz   | #16   |
| Accounts: sign-in, access tiers, Stripe test mode (done) | Shubham  | #14   |
| Proposal (one Markdown file, every member submits)       | Everyone | #13   |

**Demo path:** sign-in, quiz, plan, logged workout, one coach exchange. Everything else adds to it and must not break it. Stripe test mode is on `main` (#68) but off the demo path.

**Scope:** lifting, strength training and running. The coach gives no nutrition advice (diet, calories, supplements or meals); a nutrition question gets a short out-of-scope reply that points to a registered dietitian (8 November [design review](design-reviews/2026-11-08-review.md), decision 5; the reply is in code on `main`, #48).

## Joint-aware Plan Limits

Joint-aware starter plans currently use only the 30 curated exercise joint mappings
when joint pain is reported. This conservative restriction can produce repeated
days or no suitable plan when compatible movements are scarce. Unmapped lifts and
warm-ups are omitted; substitution reasons describe actual same-pattern replacements,
not every omitted movement. These mappings are not a medical assessment.

## Team

| Name              | Student number | Email                              | GitHub                                                 |
| ----------------- | -------------- | ---------------------------------- | ------------------------------------------------------ |
| Mohammad Harun    | 1005235844     | mohammad.harun@mail.utoronto.ca    | [@harunm1](https://github.com/harunm1)                 |
| Farnaz Moayyedian | 1003849954     | farnaz.moayyedian@mail.utoronto.ca | [@farnazmn](https://github.com/farnazmn)               |
| Shubham Panchal   | 1012431067     | s.panchal@mail.utoronto.ca         | [@shubham2110-lab](https://github.com/shubham2110-lab) |
| Nabeegh Khan      | 1001388152     | nabeegh.khan@mail.utoronto.ca      | [@nabeegh-khan](https://github.com/nabeegh-khan)       |

## Stack

| Layer    | Choice                                                                             |
| -------- | ---------------------------------------------------------------------------------- |
| App      | Next.js App Router, TypeScript (Server Components, Server Actions, route handlers) |
| UI       | Tailwind CSS, shadcn/ui, mobile-first                                              |
| Data     | PostgreSQL with Prisma                                                             |
| Files    | Private S3-compatible bucket (D3, #16)                                             |
| Auth     | Better Auth                                                                        |
| AI       | Groq first, Gemini as fallback, rule-based plan if both fail (D4, D6)              |
| Payments | Stripe in test mode, a stretch off the demo path (#14)                             |

## Repository layout

```
src/app/          pages, Server Actions and route handlers (account, onboarding, session, auth pages, api/auth, api/stripe)
src/components/   shared components (quiz form, body map, set logging, rest timer, coach chat)
src/lib/coach/    plan generation, verifier, rule-based fallback, guardrails; providers.ts is the only module that calls a coach model API, apart from the safety model check, which holds its own URL and is not called on main yet (D15)
src/lib/          database client, auth, billing, body map, onboarding and workout logic
prisma/           schema, migrations and seed
tests/            integration (PostgreSQL) and browser (Playwright) tests
eval/             coach evaluation runner and recorded results
scripts/          admin and test-database helpers
docs/             architecture, plan, research, coach evaluation, meetings, proposal section drafts
ece1724_group18_project_proposal.md   final proposal (submitted on Quercus)
```

## Local Development

Start with the [complete local setup guide](LOCAL_DEVELOPMENT.md) for Node 22,
PostgreSQL, authentication secrets, Mailpit, Stripe and the separate terminals.
The [acceptance checklist](ACCOUNTS_TESTING.md) documents expected results for
all three accounts milestones. The commands below are a database/app overview;
configure authentication and mail before testing signup.

Prerequisites: Node.js 22 (22.13 or newer; `engines` in `package.json` is `^22.13.0`, the line CI and the hosted build use), npm, and Docker Desktop with Docker Compose available.
Start Docker Desktop before running the Docker commands. When using WSL, enable
Docker Desktop integration for your distribution.

Install dependencies and copy the environment template **only for a fresh setup**
(preserve an existing `.env`):

```bash
npm install
cp .env.example .env
```

In PowerShell, use this equivalent copy command:

```powershell
Copy-Item .env.example .env
```

Docker runs PostgreSQL only; run the Next.js application locally with npm.
PostgreSQL uses host `localhost`, port `5432`, database `fitnesscoach`, username
`fitnesscoach`, and password `fitnesscoach`. The expected `DATABASE_URL` is:

```dotenv
DATABASE_URL="postgresql://fitnesscoach:fitnesscoach@localhost:5432/fitnesscoach?schema=public"
```

Start PostgreSQL and check its status:

```bash
docker compose up -d
docker compose ps
```

Wait until the `postgres` service reports `healthy`, then apply migrations, seed
the exercise dataset, and start the application. Optional local tier logins are
created when `DEMO_PASSWORD` is configured:

For a database used with an older accounts branch, complete the
[auth migration history update](ACCOUNTS.md#migration-name-update) before
deploying migrations. This avoids trying to recreate existing auth tables.

```bash
npx prisma migrate deploy
npm run db:seed
npm run dev
```

These three commands are the same in PowerShell.

Stop PostgreSQL while keeping its data in the named volume:

```bash
docker compose down
```

To reset the local database, remove the containers and named volume. This deletes
all local PostgreSQL data; run migrations and seeding again after starting it:

```bash
docker compose down -v
```

### Accounts and access tiers

For signup, email verification, login, password recovery and account setup, see
[the accounts guide](ACCOUNTS.md). Add the Better Auth and SMTP values from
`.env.example` to your existing `.env`, generate your own secret, and apply the
new migration before using `/sign-up`. On `/account`, eligible users can start a
one-time seven-day trial without a card. The guide explains server-side access
checks, admin setup, and isolated database and browser tests. For Milestone 3
Stripe test-mode Checkout, the billing portal and webhook setup, follow
[the billing guide](BILLING.md). Stripe settings are optional for free/trial
access.

The [signed-in quiz/session guide](QUIZ_SESSION_AUTH.md) covers user-owned
plans and logs, plus optional local demo logins for all four tiers.
The [coach-access guide](COACH_ACCESS.md) covers effective tier checks,
exercise-chat permissions and the database-backed AI plan request reservation.

### Coach keys

The coach reads its keys from `.env` (never committed). `COACH_PROVIDER` picks the provider that goes first (`groq` by default), and its key is required. If the other provider's key is also set, it becomes the fallback. `GROQ_MODEL` and `GEMINI_MODEL` override the default models.

```dotenv
COACH_PROVIDER="groq"
GROQ_API_KEY=""     # console.groq.com/keys
GEMINI_API_KEY=""   # aistudio.google.com/apikey
```

For the demo, set `COACH_DEMO_MODE=1` and `GEMINI_MODEL="gemini-3.5-flash-lite"`, the fallback model the 30 October eval used (D6). Each provider call then stops after 8 seconds and nothing waits for a retry; the default Gemini Flash took a median of 9.9 seconds in the first eval round, so it would time out. When the coach fails, the user gets a coach plan written earlier (`src/lib/coach/demoPlans.json`) that passes the verifier for their profile, before the rule-based plan (D12 in [ARCHITECTURE.md](ARCHITECTURE.md)). After a change to the plan prompt, refresh it from a new eval run with `npx tsx scripts/demo-plans.ts <results.jsonl> <prompt version>`.

For user-scoped coach-call storage, see
[COACH_EVENTS.md](COACH_EVENTS.md). It explains the #52 migration, metadata,
privacy boundaries and connecting the sink to an authenticated coach caller.

### Checks

Tests come in three layers (8 November design review, decision 4): unit tests for pure logic, with saved model replies instead of live calls; API mocking at the provider boundary, so timeouts, invalid JSON and rate limits are tested on purpose; and integration tests against a real PostgreSQL 16 that CI has run on every pull request since #67 (accounts, trials and billing), including authentication and the quiz and session Server Actions (#83; more in #79, PR #81). Each owner tests their own slice.

The same checks CI runs on every pull request, in this order (CI first applies the migrations to a PostgreSQL 16 service with `npm run db:migrate:test`; locally, set `TEST_DATABASE_URL` and run it before the integration tests):

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
npm run test:e2e
```

## Deploy

The app runs on Vercel (Hobby) with PostgreSQL on Neon (Free), connected through Vercel
Storage; why is decision D19 in `docs/ARCHITECTURE.md`, and the setup was agreed at the
17 November meeting (`docs/meetings/2026-11-17.md`, items 2 to 4). `vercel.json` sets the
build command to `scripts/vercel-build.ts`. On production and preview deployments it
first checks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` are both set and point at
the same Neon branch, then runs `prisma migrate deploy` (over the direct URL), the
exercise seed (`prisma db seed`, which upserts over the direct URL, with
`DEMO_PASSWORD` blanked so no demo logins are created), and `next build` (with the
pooled application URL). With any other `VERCEL_ENV` it stops and names
the setting to turn on; a local build is `npm run build`.

The project belongs to Mohammad's Vercel Hobby account: Vercel lets only the owner of a
personal-account repository import it. The repository stays public; Vercel's Hobby
limits on commit authors apply to private repositories.

One-time setup (steps 1 to 3 were done on 17 November):

1. Mohammad imports `harunm1/FitnessCoach` with **Add New > Project** and keeps the
   detected Next.js preset; `vercel.json` supplies the build command.
2. **Storage > Create Database > Neon**, Free plan, region Washington, D.C. (US East,
   next to Vercel's default function region `iad1`; Neon has no Canadian region and the
   region cannot be changed later). Neon Auth stays off: the app has its own sign-in.
   Connect it to Production, Preview and Development, with **Create database branch for
   deployment: Preview** on. The integration then sets `DATABASE_URL` (pooled, for the
   app) and `DATABASE_URL_UNPOOLED` (direct, for the Prisma CLI); production uses the
   Neon production branch, and each Git branch with a preview deployment gets its own
   Neon branch, made from the project's default branch (the production branch unless
   someone changes the default)
   ([Neon Vercel-managed integration](https://neon.com/docs/guides/vercel-managed-integration#choose-a-production-branch),
   checked 17 Nov 2026). The 17 Nov minutes record the prefix field as `DATABASE`,
   giving `DATABASE_URL`; Neon's page describes a custom prefix as added in front
   (`MYDB` gives `MYDB_DATABASE_URL`) and needed only when those names are already
   taken. Check the names under **Settings > Environment Variables**: the app and this
   build read exactly `DATABASE_URL` and `DATABASE_URL_UNPOOLED`, and a build stops
   naming whichever is missing.
3. Read the production domain from **Settings > Domains** (usually
   `<project>.vercel.app`).
4. Under **Settings > Build and Deployment**, **Build Command** can stay as it is: the
   `buildCommand` in `vercel.json` overrides the dashboard value for every build
   ([vercel.json reference](https://vercel.com/docs/project-configuration/vercel-json),
   checked 20 Nov 2026). A leftover dashboard override changes nothing, but it is
   worth removing so the dashboard does not show a command that never runs.
5. Under **Settings > Environment Variables**, scoped as listed:

   | Name                                                                               | Environment         | Value                                                                                                                                                       |
   | ---------------------------------------------------------------------------------- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `DATABASE_URL`, `DATABASE_URL_UNPOOLED`                                            | all                 | set by the Neon integration (step 2); never edit by hand                                                                                                    |
   | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`           | Production          | the private progress-photo bucket and an Object Read & Write token (D3); set 17 Nov                                                                         |
   | `GROQ_API_KEY`                                                                     | Production, Preview | from console.groq.com; set 17 Nov                                                                                                                           |
   | `GEMINI_API_KEY`                                                                   | Production, Preview | from aistudio.google.com; set 17 Nov                                                                                                                        |
   | `BETTER_AUTH_SECRET`                                                               | Production          | still needed: a random secret of 32 or more characters (the `node -e` line in `.env.example`)                                                               |
   | `BETTER_AUTH_URL`                                                                  | Production          | still needed: the production origin, `https://<project>.vercel.app`, with no path                                                                           |
   | `STRIPE_SECRET_KEY`, `STRIPE_MONTHLY_PRICE_ID`, `STRIPE_YEARLY_PRICE_ID`           | Production          | still needed: the Stripe sandbox (test mode) key and prices, as in `docs/BILLING.md`                                                                        |
   | `STRIPE_WEBHOOK_SECRET`                                                            | Production          | still needed: the signing secret of a webhook registered for `https://<project>.vercel.app/api/stripe/webhook` with the events in `docs/BILLING.md`         |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM`, `SMTP_USER`, `SMTP_PASSWORD` | Production          | still needed (not in the 17 Nov list): a hosted SMTP service with a verified sender; sign-up needs a verified address, and Mailpit does not exist on Vercel |

   `COACH_PROVIDER` stays unset: the coach defaults to Groq. `DEMO_PASSWORD` is never
   set on Vercel: demo logins are for local databases only.

   On the same page, keep **Enable access to System Environment Variables** turned
   on: the build reads `VERCEL_ENV` to decide whether to migrate, and stops with that
   setting named whenever `VERCEL_ENV` is not `production` or `preview`.

6. Deploy. Each push to `main` redeploys production and applies any new migration to
   the Neon production branch, then the seed; each pull request gets its own preview
   URL and its own Neon branch, migrated and seeded before the build. A build stops
   before any step, with the variable named, if `VERCEL_ENV` is missing, a database URL
   is missing or unreadable, the direct URL is the pooled one, or the two point at
   different branches. Request size: a Vercel Function accepts a request body of at
   most 4.5 MB and answers anything larger with `413 FUNCTION_PAYLOAD_TOO_LARGE`
   ([Vercel Functions limits](https://vercel.com/docs/functions/limitations), checked
   13 Nov 2026). Server Actions are function requests, so an upload sent through one
   (photos, #16) must stay under that size on the hosted app, whatever
   `serverActions.bodySizeLimit` says locally.
7. Deployment Protection: new Vercel projects protect preview URLs with a Vercel login.
   Previews are for checking the build and the migrations: auth is not configured on
   them (`BETTER_AUTH_URL` and `BETTER_AUTH_SECRET` are Production only), so pages that
   need a session show the error page there. Use the production URL for the demo.

Migrations run before the new build goes live, so the running version briefly meets
the new schema: keep migrations additive (new tables and nullable columns), and drop or
rename in a later change. A preview branch is made from the default branch, so it holds
a copy of production's accounts: treat preview URLs as private and keep Deployment
Protection on. Neon deletes a preview branch when its last Vercel deployment is
deleted: on Hobby, Vercel keeps preview deployments 30 days by default, or delete all
of that Git branch's preview deployments by hand to clean up at once
([preview branch cleanup](https://neon.com/docs/guides/vercel-branch-cleanup), checked
17 Nov 2026); delete stale branches in the Neon console if the Free plan's branch limit
is reached.

The seed downloads the free-exercise-db list from GitHub (`prisma/seed.ts`) on every
hosted build. If GitHub is unreachable, or the list upstream drops an exercise that has
curated cues, the seed step fails and the build stops before going live; the running
version stays up. Redeploy once GitHub answers; for a dropped exercise, update
`prisma/exerciseCueData.ts`.

If `prisma migrate deploy` fails partway through a migration, Prisma records the
failure and refuses later deploys until it is resolved. Either undo whatever part of
the migration did apply and run `npx prisma migrate resolve --rolled-back
<migration_name>`, or finish the migration by hand and run `--applied` instead; run
either with `DATABASE_URL` set to that branch's direct string (`DATABASE_URL_UNPOOLED`
in Vercel), then redeploy.

## How we work

- Tasks live on the [project board](https://github.com/users/nabeegh-khan/projects/3): Backlog, Ready, In progress, In review, Done.

- One Issue per task, assigned to whoever takes it.
- Code: one short branch per Issue, named `name/issue-topic` (`farnaz/16-progress`), a pull request with `Closes #<n>`, one teammate review, squash and merge. Merge `main` into your branch every few days.
- Reviews: a request gives three days. With no review by then, the author says so in a dated comment on the pull request and squash-merges (D14 in `docs/ARCHITECTURE.md`).
- Documentation (`docs/`, README, meeting notes) goes straight to `main`, no pull request.
- Commits: `<type>(<scope>): <summary>`, imperative, under 50 characters (`feat`, `fix`, `docs`, `chore`, `ci`).
- Everyone commits their own work; the course reads contribution from the Git history.
- Short meeting notes in `docs/meetings/`: decisions and next steps only. Decisions also go in the decisions table in `docs/ARCHITECTURE.md`. AI use logged in `ai-session.md`.
