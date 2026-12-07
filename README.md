# FitnessCoach

## Video Demo

The video demo can be accessed via [this link](https://drive.google.com/file/d/10ByScwT1HHhia__5VaA2rxucpY0QnjBT/view?usp=sharing).

## 1. Team Information

| Name              | Student number | Email                              | GitHub                                                 |
| ----------------- | -------------- | ---------------------------------- | ------------------------------------------------------ |
| Mohammad Harun    | 1005235844     | mohammad.harun@mail.utoronto.ca    | [@harunm1](https://github.com/harunm1)                 |
| Farnaz Moayyedian | 1003849954     | farnaz.moayyedian@mail.utoronto.ca | [@farnazmn](https://github.com/farnazmn)               |
| Shubham Panchal   | 1012431067     | s.panchal@mail.utoronto.ca         | [@shubham2110-lab](https://github.com/shubham2110-lab) |
| Nabeegh Khan      | 1001388152     | nabeegh.khan@mail.utoronto.ca      | [@nabeegh-khan](https://github.com/nabeegh-khan)       |

## 2. Motivation

Many people start exercise programs but struggle to sustain them. A retrospective study of 5,240 new members at a fitness centre found that 63% abandoned activities before month three and fewer than 4% remained after 12 months (Sperandei et al., 2016). Membership does not measure exercise participation, but it shows how quickly routines lose momentum. The team chose this problem because a fixed routine cannot adapt to the person, and adherence depends on guidance that does. FitnessCoach serves beginners and experienced exercisers who want instruction adapted to their goals, schedules, equipment, injuries and feedback, without a trainer's cost.

Existing services: SensAI offers conversational coaching (SensAI, 2026), Google Health Coach generates plans but requires a Fitbit or Pixel Watch (Google, 2026), and Future offers human coaching (Future, 2026). In a review of JEFIT, Hevy, Google Health and JuggernautAI (`docs/COMPETITORS.md`), none of the four combined a verified strength and running plan with body-map feedback (FitnessCoach team, 2026). Code verifies plans before display because AI output can be incomplete, and saved plans and sessions keep coach guidance relevant.

## 3. Objectives

A short quiz gives users a weekly gym, running or hybrid plan tailored to their goals, equipment, schedule and injuries. They log sessions and can ask the coach about their saved plan. The technical objective is trustworthy, resilient coaching: code verifies every plan before display, and service failures must not lose user data or leave the screen empty. Five objectives were evaluated:

1. Complete the core path (quiz, plan, logged set, coach exchange) under integration and Playwright tests.
2. Run every coach-generated or rule-generated plan through one verifier before display (`src/lib/coach/verify.ts`).
3. Keep the app usable through retry, a second provider and rule-based plans when providers fail.
4. Enforce each user's access tier on the server for every request (`src/lib/auth/access-policy.ts`).
5. Build and test every pull request in CI (`.github/workflows/ci.yml`).

## 4. Technical Stack and Architecture

| Layer    | Choice                                                       | Why                                                                                |
| -------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| App      | Next.js 16 App Router, TypeScript, full stack                | One codebase; Server Components read, Server Actions write                         |
| UI       | Tailwind CSS 4, shadcn/ui on Base UI                         | Component library with the app's own theme                                         |
| Data     | PostgreSQL 16 with Prisma 7, 23 models                       | Relational plans, workouts and logs; migrations in `prisma/migrations`             |
| Files    | Private Cloudflare R2 bucket (S3-compatible)                 | Only the key is stored in `ProgressPhoto`; files are read through short-lived URLs |
| Auth     | Better Auth, four access tiers                               | Verified email sign-in; tier checked on the server                                 |
| AI       | Groq first, Gemini as fallback, rule-based plan if both fail | Chosen by a fixed-profile evaluation (`docs/COACH_EVAL.md`)                        |
| Payments | Stripe test mode                                             | Subscriptions and webhooks, optional for free and trial use                        |
| Hosting  | Vercel Hobby and Neon Free                                   | Preview URL and database branch per pull request                                   |

![Architecture: browser, one Next.js app on Vercel, PostgreSQL through Prisma, private R2 bucket, Stripe, email and model providers](docs/img/report/architecture.png)

**Request path.** A page is a Server Component that reads through Prisma. A change (quiz, set, photo, subscription) is a Server Action that checks the session, validates input with a schema and writes to PostgreSQL, in a transaction where several rows must agree (`src/lib/coach/saveWeek.ts` saves the profile and the whole week together). The five route handlers are the Better Auth endpoint, the Stripe webhook, the two signed-link downloads (photos and exports) and the streamed coach reply, because a stream or a file download cannot be a Server Action.

**The coach.** `src/lib/coach/providers.ts` is the only module that calls a model. A reply is untrusted until code has checked it:

- A safety screen runs first on chat messages: a model check under a written policy with a 3 second limit, a word list as the deterministic floor, then a short check-in naming 9-8-8 for distress wording.
- Plans pass `verify.ts`: every exercise id exists in the library, fits the user's equipment, avoids reported injury muscles and joints, appears once a day, and the number of days matches. The schema requires a target effort of 6 to 9 on each exercise. The quiz saves a rule-based plan after the same check. "Personalize with the coach" then asks the model on request: a rejected plan is retried once with the problems listed, a provider failure goes to the second provider, and the coach's plan is saved only if the verifier passed it (`personalize.ts`, `generatePlan.ts`).
- Chat replies stream a sentence at a time and each sentence is checked before it is sent (`chatStream.ts`, `src/app/api/coach/route.ts`); a reply that stops early or ends mid-sentence gets a cut-short note.
- Chat is limited to 5 attempts a minute and 50 a day per user, taken before any model call. The limiter lives in memory per server instance; the saved-message count in PostgreSQL is the backstop across instances.
- When Groq or Gemini fails with a rate limit, a server error or a timeout, the next minute or more of plan and chat calls asks the other provider first, so users do not each wait out the failing one (`providerHealth.ts`; the memory is per server instance).
- Every model call is logged with provider, prompt version, latency and outcome (`CoachEvent`).
- In demo mode (`COACH_DEMO_MODE=1`) each provider call stops after 8 seconds and real replies from the coach evaluation are served from `src/lib/coach/demoPlans.json` when the coach fails.

![The quiz gives a rule-based starter plan; Personalize asks Groq, then Gemini; every plan passes the same verifier before it is saved](docs/img/report/coach-plan-path.png)

**Why the checks live in code.** In the coach evaluation a plan that looked right named exercises the library does not hold; only a check against the library caught it (`docs/COACH_EVAL.md`, round 2). CI replays that evaluation (`src/lib/coach/evalReplay.test.ts`). The design, every decision with the option it beat, and the research behind them are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and its decision log.

## 5. Features

| Feature                                                                                                            | Meets                       | Owner                          | Evidence and one limit                                                                                           |
| ------------------------------------------------------------------------------------------------------------------ | --------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| Verified email sign-in, password recovery, password reset that revokes sessions                                    | Advanced 1: authentication  | Shubham                        | `src/lib/auth`. Needs working SMTP delivery                                                                      |
| Four tiers (FREE, TRIAL, PRO, ADMIN) checked on the server with expiry                                             | Advanced 1: authorization   | Shubham                        | `access-policy.ts`. Admin promotion needs an operator command (`docs/ACCOUNTS.md`)                               |
| One-time seven-day trial, no card; a conditional update stops repeats                                              | Extends advanced 1          | Shubham                        | `src/lib/auth`. One trial per account                                                                            |
| Stripe Checkout, customer portal, signed webhooks, access only after reconcile                                     | Extends advanced 1          | Shubham                        | `src/lib/billing`, `docs/BILLING.md`. Test mode, no plan switching                                               |
| Quiz saving a profile and a plan in PostgreSQL                                                                     | Frontend, server, database  | Mohammad, Nabeegh (plan logic) | `src/app/onboarding`. Injury notes parse supported body areas only                                               |
| Exercise library: 876 exercises, 30 with curated cues and common mistakes                                          | PostgreSQL                  | Mohammad                       | `prisma/seed.ts`. Other exercises carry the dataset's steps only                                                 |
| Rule-based starter plan, hybrid week for running and both                                                          | Server logic                | Nabeegh                        | `defaultPlan.ts`, `hybridWeek.ts`, `saveWeek.ts`. The coach writes strength days only                            |
| Scheduled deload week: half the sets or half the run distance, every six weeks by default, with Skip               | Server logic, PostgreSQL    | Nabeegh                        | `src/lib/plans/deloadSchedule.ts`. Lighter weight is asked for through effort, not load                          |
| Today's session: log sets and runs, rest timer, finish                                                             | Frontend and backend        | Mohammad                       | `src/app/session`. No adding exercises mid-workout                                                               |
| Readiness check (Tired, Sore, Short on time) lightens a strength session; the plan is unchanged                    | Frontend, PostgreSQL        | Nabeegh                        | `Workout.readiness`. The set and exercise cuts are our own choice, not sourced                                   |
| Log a past workout, run or strength, from History                                                                  | Frontend, server logic      | Nabeegh                        | `/history/log`. Saved at 17:00 UTC of the chosen day, with no duplicate check                                    |
| Plates and warm-up helper under barbell sets, in the user's kg or lb                                               | Frontend, server logic      | Nabeegh                        | `src/lib/calc/plateLoad.ts`. Barbell lifts only; fixed standard plate set                                        |
| Joint-aware substitutions and pain traffic light (0 to 2 repeat, 3 to 5 hold, 6 to 10 stop)                        | Extends session safety      | Mohammad                       | `jointSubstitutions.ts`, `painTrafficLight.ts`. Curated mappings, not a medical assessment                       |
| Body map opening the exercise coach                                                                                | Frontend, external API      | Mohammad                       | `BodyMap.tsx`                                                                                                    |
| Coach chat and "Personalize with the coach" behind verifier and guardrails                                         | Advanced 2: external AI API | Nabeegh                        | section 4. Free model tiers rate-limit, so replies can be slow                                                   |
| Progress page: two weekly streaks, calendar, muscle map                                                            | Frontend, PostgreSQL        | Farnaz                         | `src/app/progress`. Loads a year of workouts per visit                                                           |
| Progress and form photos: resize, strip metadata, private R2, signed URL                                           | Cloud storage               | Farnaz                         | `src/lib/photos`. 1,000 photos per account; view links last 5 minutes                                            |
| Body weight log and CSV and PDF exports, 60 second signed downloads                                                | PostgreSQL, cloud storage   | Nabeegh                        | `src/lib/exports`. A weight entry can be replaced, not deleted; the report covers the current month              |
| Navigation, light and dark theme                                                                                   | Responsive design           | Farnaz, Nabeegh                | `src/components/nav`                                                                                             |
| Error screens on the main pages with Try again, an app-styled 404, one server log line per error                   | Resilience, observability   | Nabeegh                        | `src/app/*/error.tsx`, `src/instrumentation.ts`. Client-side errors are not logged                               |
| How-to video link on every exercise, a YouTube search built in code from its name                                  | Frontend, server logic      | Nabeegh                        | `src/lib/exercises/videoLink.ts`. Search results are YouTube's, not vetted by us                                 |
| Coaching style picker (technical, supportive, direct, drill sergeant): wording only                                | Frontend, server logic      | Nabeegh                        | `src/lib/coach/persona.ts`. Kept in a cookie on the device, not on the account                                   |
| Body-map follow-up: four tap-only questions after a set; a pain answer gets the fixed stop reply                   | Frontend, server logic      | Nabeegh                        | `src/lib/coach/bodyMapFollowUp.ts`. Questions and answers are fixed, with no free text                           |
| Coach remembers earlier pain and warning-sign reports (area, date); see and clear it                               | Frontend, PostgreSQL        | Nabeegh                        | `src/lib/coach/tools/earlierReports.ts`. Last 60 days, five lines at most                                        |
| Load guard: a requested load over 10% above the user's estimated one-rep max is not approved                       | Server logic                | Nabeegh                        | `src/lib/coach/loadGuard.ts`. Lifts logged in the last 8 weeks; odd wording can slip past                        |
| Hevy CSV import keeps titles it cannot match as the user's own exercises; History cards show run distance and pace | Frontend, PostgreSQL        | Nabeegh                        | `src/lib/import`, `src/app/history`. Own exercises carry no muscles or cues, so plans and the body map skip them |
| Per-call coach log with token counts                                                                               | Observability               | Shubham, Nabeegh               | `coachSink.ts`                                                                                                   |

Row-by-row checks against the course requirements are in [docs/report/FEATURE_AUDIT.md](docs/report/FEATURE_AUDIT.md).

**Authentication and authorization (advanced feature 1).** Better Auth handles email and password registration, verification, sign-in, recovery and sign-out. Protected pages and actions take the user's identity from a verified server session and scope every personal record to it. Access tiers are checked against current database entitlements and expiry before protected work, never against a hidden button or a browser-supplied tier; an expired trial falls back to FREE. Stripe extends this: a success redirect grants nothing, and PRO access follows only from signed webhooks and a billing refresh that reconcile the subscription and the paid invoice. The app stores Stripe identifiers and access deadlines, not card details.

**External AI API (advanced feature 2).** The quiz saves a rule-based plan, so a new user always has a week to follow with no model call. "Personalize with the coach" asks the model for a gym plan, or for the gym days of a gym-and-running week, built from the same profile and exercise library. Code checks the reply against the library, the user's equipment, painful muscles and joints and the requested days; only a passing plan replaces the current one, and the page says which happened. Chat is open to trial, pro and admin users, runs the safety screen before any model call and streams checked sentences. If both providers fail, a fixed message says the coach cannot answer and that planning and logging still work. PostgreSQL holds the profile, plan, conversation and each model call. On every chat turn the server reads the signed-in user's own training history, recent workouts and body-weight trend from PostgreSQL through read-only tools (`src/lib/coach/tools`), taking the user id from the session and never from the message, so advice is tailored to that user and another user's data cannot be read. When a message asks for a load more than 10% above the user's estimated one-rep max on a lift logged in the last 8 weeks (the top of the 2 to 10% progression range in the ACSM position stand), code adds the verdict to the prompt and replaces a reply that approves the jump with one written from the same numbers.

**Photos.** A photo over 4 MB or 2,048 px is first shrunk in the browser. On the server, `processPhoto` (`src/lib/photos/process.ts`) re-encodes every progress photo with sharp as a WebP of at most 1,600 px and never asks sharp to keep metadata, so GPS and other EXIF data are not carried over; a test checks that the output has none. Files go to a private R2 bucket; the gallery lists only the signed-in user's photos, with view links of 5 minutes and downloads of 60 seconds.

## 6. User Guide

1. **Sign up.** Open `/sign-up`, enter a name, email and a 12 to 128 character password, then follow the verification link sent to the inbox and sign in. New accounts have FREE access. On `/account`, **Start free trial** gives seven days of coach access without a card.

   ![Sign-up form](docs/img/report/accounts-sign-up.png)

   ![Active trial with its expiry date](docs/img/report/accounts-trial-active.png)

2. **Take the quiz.** Open `/onboarding`. Choose a goal, training mode, experience, days per week and equipment, add optional injury notes, then **Save profile** to store the answers and generate a plan, and **View your plan**.

   ![Quiz with generic, unsaved answers](docs/img/user-guide-quiz.png)

   ![Plan name and scheduled day](docs/img/user-guide-plan.png)

3. **Personalize with the coach.** On Coach (trial, pro or admin), select **Personalize with the coach**. A message says whether the coach's plan passed every check or the current plan stays. For a gym-and-running week it rewrites the gym days and keeps your runs; a running-only week stays as the quiz built it.

4. **Ask the coach.** Type a question about the plan, or tap a muscle on the body map in the session screen. The reply streams in, in 2 to 4 sentences unless more detail is asked for; **Coaching style** on Coach (Technical, Supportive, Direct or Drill sergeant) changes only the wording, and an exercise's coach panel in Explore by muscle opens with four tap-only questions, **How did that set feel?**; if the coach cannot answer safely, a fixed message appears and nothing is lost. If a page fails to load, an error screen offers **Try again**; on the main pages it also says what is still saved.

5. **Log a session.** On Session, answer **How are you feeling today?** (Feeling fine, Tired, Sore or Short on time; hidden on a run day): Tired takes one set off exercises with three or more sets, Tired and Sore add an effort-7 note, and Short on time keeps the first half of the exercises; the stored plan never changes. Then select **Start workout**, enter reps and weight and tap the checkmark for each set; the rest timer starts. Select **Finish workout** to save. In a deload week the session shows a label and lighter sets, with **Skip this deload** to train as usual. Each exercise on the workout page has a **How-to videos** link. To log a run, open **Progress**, then **Log a run**, and enter date, distance and time; pace reads min/km, or min/mi when miles are chosen on `/account`. To add a session you did not log live, open **History**, then **Log a past workout**, choose a run or a strength workout and a day up to today (**Strength** or **Run**; a strength workout takes library exercises with 1 to 10 sets of reps and an optional weight, and optional minutes and a note), and save.

   ![Set-entry table](docs/img/user-guide-session.png)

   ![Log a run form and latest runs](docs/img/report/user-guide-runs.png)

6. **Progress, photos and exports.** **Progress** shows weekly streaks, a calendar (tap a day for its sets), the body map and the muscles trained this month. Log body weight with **Save weight**. Under **Photos**, choose Progress or Form photo, **Take photo** or **Choose File**, then **Upload photo**. **Take photo** is the in-app camera: a phone or tablet opens its own camera app, and a computer shows a live webcam preview with **Capture** and **Cancel**; the browser asks for the camera only after the tap, and, when the browser can read it, the photo is shrunk to a JPEG of at most 1,600 px before upload. Under **Account**, **Open Your data** offers CSV exports and the monthly PDF report, and **What the coach remembers** lists earlier pain and warning-sign reports (area and date) with **Clear what the coach remembers**.

   ![Streaks and calendar](docs/img/user-guide-progress.png)

   ![Muscles worked on the body map](docs/img/report/user-guide-progress-bodymap.png)

   ![Body weight form and chart](docs/img/user-guide-weight.png)

   ![Photo upload form](docs/img/user-guide-photo-upload.png)

   ![Two saved form photos](docs/img/report/user-guide-photo-saved.png)

   _The photos shown are AI-generated (Google Gemini) and placed into a screenshot of the saved-photo list; they are not real uploads._

   ![Your data page with exports](docs/img/report/user-guide-exports.png)

7. **Billing (test mode).** On `/account`, choose Monthly or Yearly and **Upgrade to PRO (test)**, pay with a Stripe sandbox card, then wait for billing status or select **Refresh billing status**. **Manage billing** opens the customer portal; cancellation at period end keeps PRO until the paid deadline.

   ![Stripe Sandbox Checkout at CA$10 per month](docs/img/report/accounts-stripe-checkout.png)

## 7. Development Guide

Prerequisites: Node.js 22.13 or newer (22.22.2 avoids npm engine warnings from locked test dependencies), npm, Git and Docker Desktop with Compose. Full steps are in `docs/LOCAL_DEVELOPMENT.md`.

1. **Clone and configure.** Clone, copy `.env.example` to `.env` (`cp` on macOS or Linux) and run `npm ci`. Set `BETTER_AUTH_SECRET` to `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and `BETTER_AUTH_URL=http://localhost:3000`. Never commit `.env`.
2. **Local email.** Run `docker run --rm --name fitnesscoach-mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit:latest`, set `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_SECURE=false` and `SMTP_FROM="FitnessCoach <noreply@fitnesscoach.local>"`. Verification mail appears at `http://localhost:8025`.
3. **Database and app.** `.env.example` already holds the local `DATABASE_URL`, `postgresql://fitnesscoach:fitnesscoach@localhost:5432/fitnesscoach?schema=public`. Run:

```powershell
docker compose up -d
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Migrations create 23 models; the seed loads 876 exercises from free-exercise-db with cues. Register at `/sign-up`, verify through Mailpit and open `/account`. No Stripe key is needed.

4. **Coach keys.** Set `GROQ_API_KEY` and `GEMINI_API_KEY`; `COACH_DEMO_MODE=1` and `GEMINI_MODEL=gemini-3.5-flash-lite` suit the demo.
5. **Cloud storage.** In Cloudflare R2, create a bucket with public access off and an Object Read and Write token limited to it. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` in `.env` and in Vercel, then restart. Without them the photo screens say storage is not set up; tests use an in-memory store.
6. **Demo logins.** Set `DEMO_PASSWORD` (12 to 128 characters) in `.env` before the seed in step 3, or set it and run `npm run db:seed` again; the seed creates verified local logins for the four tiers and prints each email. This never happens on Vercel.
7. **Optional Stripe.** Create one product with monthly and yearly prices, set `STRIPE_SECRET_KEY`, `STRIPE_MONTHLY_PRICE_ID` and `STRIPE_YEARLY_PRICE_ID`, run `stripe listen` with the events in `docs/BILLING.md` and set `STRIPE_WEBHOOK_SECRET` to the listener's `whsec_` secret, not a Dashboard endpoint secret. Configure the portal for payment-method updates and cancellation at period end, and turn off plan changes. Reaching Checkout alone does not verify payment reconciliation; follow the sandbox checks in `docs/BILLING.md`.

**Tests.** CI (`.github/workflows/ci.yml`) runs on every pull request and every push to `main`, with a PostgreSQL 16 service container: `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` (Vitest unit and component tests), `npm run test:integration` (Vitest against PostgreSQL after `npm run db:migrate:test`; locally it needs `TEST_DATABASE_URL`), the production build through `scripts/vercel-build.ts`, and `npm run test:e2e` (Playwright, Chromium). The same scripts run locally; `npm run test:e2e` needs `npm run build` first, because it starts the built app against the test database with a stub mail server and model. The green run on `main` on 6 December (commit `db19a7a`) passed 3,987 unit tests in 306 files, 263 integration tests in 27 files and 75 end-to-end tests from 29 spec files. On 30 November a fresh clone passed setup, migrations, seed and signup through verification ([evidence](docs/report/SETUP_VERIFICATION.md)).

**Credentials.** No API keys or secrets are committed. The values needed to run the coach and cloud storage locally are sent to the TA separately. Credentials sent to TA.

## 8. Deployment Information

Live URL: https://fitness-coach-psi-olive.vercel.app, on Vercel Hobby with Neon Free PostgreSQL in Washington D.C., beside Vercel's `iad1` functions. `vercel.json` runs `scripts/vercel-build.ts`, which checks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` name the same Neon branch, runs `prisma migrate deploy`, seeds the library with no demo logins and runs `next build`. Each push to `main` redeploys production and applies migrations; each pull request gets a preview URL and its own Neon branch. Verification email is sent through Nodemailer with an SMTP provider (Resend) set in the Vercel environment.

Known limits: the free tiers of Groq, Gemini, Neon and Vercel rate-limit or cap usage, so the coach has a fallback chain and a demo mode.

## 9. AI Assistance and Verification (summary)

Four interactions, one per member, are in [`ai-session.md`](ai-session.md).

- **Where AI helped.** The team used AI to draft and review code and tests (the streaming route, verifier tests, repeated-set-save tests, billing and photo tests), to read library documentation, to debug and to check sources. Architecture choices were made from evidence in `docs/RESEARCH.md` and `docs/COACH_EVAL.md`, with AI used to explore options.
- **A representative mistake.** While checking Stripe cancellation, the AI's first guidance gave a `stripe listen` command that the installed Stripe CLI rejected because it named no events. Running it showed the error; the documented command now lists the events with `--events`, and the cancellation fix itself was accepted only after a regression test failed on the old mapping and a sandbox run showed the notice (`ai-session.md`, "Stripe cancellation not shown on the account page", 1 December).
- **How correctness was verified.** Tests first, shown failing where behaviour changes; type check, lint and Prettier; unit, integration (PostgreSQL) and end-to-end suites in CI on the pushed commit; manual checks of user flows (the Stripe sandbox flow, large and non-image photo uploads, two open tabs); and a separate reviewer reading each change without the author's reasoning. Model output is never trusted directly: the verifier and guardrails are code.
- **Limit.** AI-written tests that pass on the first run only pin existing behaviour, so each pull request states which tests were red first.
- **Evaluation.** The coach was evaluated against criteria written before each run (`docs/COACH_EVAL.md`). Groq and Gemini each passed the verifier on the first reply for 10 of 10 profiles with a capped exercise list; Groq's median reply took 3.5 s and Gemini's 9.9 s, so Groq stayed the lead provider. With the whole library offered, the production chain passed on the first reply for 9 of 10 profiles, the threshold set beforehand, and CI replays those replies.

## 10. Individual Contributions

Counts from GitHub on 6 December 2026, through commit `39a810e`: merged pull requests by author, commits on `main` (merge commits excluded), and teammates' pull requests each member reviewed.

| Member                             | Merged PRs | Commits on `main` | PRs reviewed |
| ---------------------------------- | ---------- | ----------------- | ------------ |
| Mohammad Harun (@harunm1)          | 13         | 77                | 17           |
| Farnaz Moayyedian (@farnazmn)      | 10         | 19                | 9            |
| Shubham Panchal (@shubham2110-lab) | 12         | 42                | 12           |
| Nabeegh Khan (@nabeegh-khan)       | 117        | 492               | 26           |

**Mohammad Harun (@harunm1).** Built the quiz screens and wired them to the backend, the workout session (set logging with retry-safe saves, timer, elapsed time, finish), run tracking, the interactive body map, the curated exercise library and cues, joint-aware substitutions, the pain traffic light with stop-set logging and readability fixes across pages. Set up the production Vercel deployment and the Neon integration on his own accounts, configured the Resend SMTP provider and recorded the video demo. Drafted proposal section 1 (motivation) and, for this report, the motivation, objectives, quiz and session user guide, his feature rows, deployment notes, contributions and lessons learned.

**Farnaz Moayyedian (@farnazmn).** Built progress tracking and cloud storage: private Cloudflare R2 photo storage with sharp resizing, metadata removal, signed viewing links and deletion that removes the file before the row; profile photos with a framing editor and two-tab overwrite protection; the upload size limit with a browser test of photo shrinking; the Progress page with its streak and muscle logic; the shared nav bar and light and dark theme across the app; and export buttons visible in both themes. Helped choose the LLM provider, and researched the nearby-gyms idea and recommended leaving it as future work. Drafted proposal section 4 and, for this report, the photo and progress features, user guide steps, contributions and lessons learned.

**Shubham Panchal (@shubham2110-lab).** Built the accounts foundation: verified sign-in and password recovery, four access tiers and the one-time trial, and Stripe sandbox subscriptions with the customer portal and signed-webhook reconciliation, with integration and browser tests in CI. Connected the quiz and workout flow to verified users, isolated exercise-coach chats per user, and built entitlement guards, the per-user plan limit, user-owned coach-event storage and the guarded streamed chat endpoint. Wrote the account, billing and storage guides and the PostgreSQL Docker setup. Drafted proposal section 3 (plan and responsibilities) and, for this report, the account features, the accounts and billing user guide with screenshots, the development guide, clean-clone verification, the requirement audit, contributions and lessons learned; during verification, reproduced and fixed a missing cancellation notice.

**Nabeegh Khan (@nabeegh-khan).** Built the foundation (Prisma schema, migrations, exercise seed, CI) and the AI coach: providers with fallback, plan verifier, starter-plan rules, hybrid and running weeks, guarded streaming chat, demo mode, "Personalize with the coach", the deload week and the coach evaluation with its CI replay. Wrote the deployment's repository side, set up shadcn/ui and the app shell, and built error screens, history pages, Hevy CSV import, program templates, in-app photo capture, body weight and exports, coaching styles, pain-report memory and the load guard. Wrote the architecture and research documents and proposal section 2, drafted his report sections, and integrated and edited all four members' drafts into this report, checking each claim against the code.

## 11. Lessons Learned and Concluding Remarks

**A model proposes; code decides.** The coach is useful only because every plan and reply is checked against what the code owns: the exercise library, the user's equipment and injuries, and the requested days; that check is the feature. The fault that mattered most on the live site, a chat reply reported as failed after it had been saved, was in our own streaming code, not the provider's, and was found by reproducing the cause instead of guessing it.

**Connect the whole journey early and test it where users run it.** Features that worked alone showed problems only once the quiz, plan, logging and chat were joined, and we joined them later than ideal, which left less time for bugs at the boundaries between interface, database and session state. Clicking through the live site as a user found what no unit test caught: no way out of the account page after sign-in, a page without dark mode, body-map muscles drawn outside the body. Most of that walking-through happened on localhost near the deadline. A small end-to-end version on the deployed app in the first week of November, with simple screens and rule-based plans, would have been tested while changes were cheap, and the live site deserved a walk-through on a phone much earlier.

**External services must agree with the app.** Account access depends on verification email, trial expiry, subscription state and record ownership agreeing across interface, server and database. Stripe showed a scheduled cancellation that our account page missed, because the integration read one cancellation field and not another; comparing real service responses with our assumptions caught it although the tests passed. Rate limits on three free services shaped the design: a provider fallback chain, a cached demo path and a database per pull request. The whole signup, verification, payment and cancellation journey is worth testing early on a fresh setup, which also keeps setup instructions current.

**Teamwork.** In the last two weeks reviews took longer than code; small pull requests with one issue each kept them possible. Working in a shared codebase meant reading reviews carefully and raising problems in someone else's code with its owner.

**Concluding remarks.** FitnessCoach delivers the core path end to end on the live site: a quiz that saves a verified plan, logged sessions, progress with private photo storage, and a coach whose every plan and reply passes checks in code. The team's main lesson is shared: connect the whole journey early and test it where users will run it.

## References

- FitnessCoach team. (2026, November 25). _Competitor review_ (`docs/COMPETITORS.md`).
- Future. (2026). _Future: Custom, 1-on-1 personal training_. https://future.co/
- Google. (2026, November 25). _Get started with the Google Health Coach_. Google Health Help. https://support.google.com/googlehealth/answer/16961408
- SensAI. (2026). _SensAI: Workout planner_. App Store. https://apps.apple.com/us/app/id6738963099
- Sperandei, S., Vieira, M. C., & Reis, A. C. (2016). _Adherence to physical activity in an unsupervised setting: Explanatory variables for high attrition rates among fitness center members_. https://doi.org/10.1016/j.jsams.2015.12.522
