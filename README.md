# FitnessCoach

A web app that turns a short quiz into a weekly gym, running or hybrid plan, with an AI coach whose output code verifies before the user sees it. ECE1724 Advanced Web Development, University of Toronto, Fall 2026, team 18. Live at https://fitness-coach-psi-olive.vercel.app

## Video Demo

The video demo can be accessed via [this link](https://drive.google.com/file/d/1CufkvrB7_6prBmX5YGTl7x68Zj4Z90YT/view?usp=sharing).

## 1. Team Information

| Name              | Student number | Email                              | GitHub                                                 |
| ----------------- | -------------- | ---------------------------------- | ------------------------------------------------------ |
| Mohammad Harun    | 1005235844     | mohammad.harun@mail.utoronto.ca    | [@harunm1](https://github.com/harunm1)                 |
| Farnaz Moayyedian | 1003849954     | farnaz.moayyedian@mail.utoronto.ca | [@farnazmn](https://github.com/farnazmn)               |
| Shubham Panchal   | 1012431067     | s.panchal@mail.utoronto.ca         | [@shubham2110-lab](https://github.com/shubham2110-lab) |
| Nabeegh Khan      | 1001388152     | nabeegh.khan@mail.utoronto.ca      | [@nabeegh-khan](https://github.com/nabeegh-khan)       |

[TODO: Nabeegh: each member confirms the email above is active.]

## 2. Motivation

Many people start exercise programs but struggle to sustain them. A retrospective study of 5,240 first-time members at a fitness centre found that 63% stopped paying before month three and 3.7% remained members after 12 months (Sperandei et al., 2016). Membership does not measure exercise participation, but it shows how quickly routines lose momentum. FitnessCoach serves beginners and experienced exercisers who want instruction adapted to their goals, schedules, equipment, injuries and feedback, without a trainer's cost.

Existing services: SensAI offers conversational coaching (SensAI, 2026), Google Health Coach generates plans but requires a Fitbit or Pixel Watch (Google, 2026), and Future offers human coaching (Future, 2026). In a 25 November review of JEFIT, Hevy, Google Health and JuggernautAI (`docs/COMPETITORS.md`), the team did not find an app that combines a verified strength and running plan with body-map feedback (FitnessCoach team, 2026). Code verifies plans before display because AI output can be incomplete, and saved plans and sessions keep coach guidance relevant.

## 3. Objectives

A short quiz gives users a weekly gym, running or hybrid plan tailored to their goals, equipment, schedule and injuries. They log sessions and can ask the coach about their saved plan. The technical objective is trustworthy, resilient coaching: code verifies every plan before display, and service failures must not lose user data or leave the screen empty. Five objectives were evaluated:

1. Complete the core path (quiz, plan, logged set, coach exchange) under integration and Playwright tests.
2. Run every coach-generated or rule-generated plan through one verifier before display (`src/lib/coach/verify.ts`).
3. Keep the app usable through retry, a second provider and rule-based plans when providers fail (D6).
4. Enforce each user's access tier on the server for every request (`src/lib/auth/access-policy.ts`).
5. Build and test every pull request in CI (`.github/workflows/ci.yml`).

## 4. Technical Stack and Architecture

| Layer    | Choice                                                       | Why (decisions in `docs/ARCHITECTURE.md`)                                               |
| -------- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| App      | Next.js 16 App Router, TypeScript, option A (full stack)     | One codebase; Server Components read, Server Actions write (D1)                         |
| UI       | Tailwind CSS 4, shadcn/ui on Base UI                         | Component library with the app's own theme (D20)                                        |
| Data     | PostgreSQL 16 with Prisma 7, 23 models                       | Relational plans, workouts and logs; migrations in `prisma/migrations` (D2)             |
| Files    | Private Cloudflare R2 bucket (S3-compatible)                 | Only the key is stored in `ProgressPhoto`; files are read through short-lived URLs (D3) |
| Auth     | Better Auth, four access tiers                               | Verified email sign-in; tier checked on the server                                      |
| AI       | Groq first, Gemini as fallback, rule-based plan if both fail | Chosen by a fixed-profile evaluation (D4, D6, `docs/COACH_EVAL.md`)                     |
| Payments | Stripe test mode                                             | Subscriptions and webhooks, optional for free and trial use                             |
| Hosting  | Vercel Hobby and Neon Free                                   | Preview URL and database branch per pull request (D19)                                  |

![Architecture: browser, one Next.js app on Vercel, PostgreSQL through Prisma, private R2 bucket, Stripe, email and model providers](docs/img/report/architecture.png)

**Request path.** A page is a Server Component that reads through Prisma. A change (quiz, set, photo, subscription) is a Server Action that checks the session, validates input with a schema and writes to PostgreSQL, in a transaction where several rows must agree (`src/lib/coach/saveWeek.ts` saves the profile and the whole week together). The five route handlers are the Better Auth endpoint, the Stripe webhook, the two signed-link downloads (photos and exports) and the streamed coach reply, because a stream or a file download cannot be a Server Action.

**The coach.** `src/lib/coach/providers.ts` is the only module that calls a model. A reply is untrusted until code has checked it:

- A safety screen runs first on chat messages: a model check under a written policy with a 3 second limit, a word list as the deterministic floor, then a short check-in naming 9-8-8 for distress wording (D15).
- Plans pass `verify.ts`: every exercise id exists in the library, fits the user's equipment, avoids reported injury muscles and joints, appears once a day, and the number of days matches. The schema requires a target effort of 6 to 9 on each exercise (D17). The quiz saves a rule-based plan after the same check. "Personalize with the coach" then asks the model on request: a rejected plan is retried once with the problems listed, a provider failure goes to the second provider, and the coach's plan is saved only if the verifier passed it (`personalize.ts`, `generatePlan.ts`).
- Chat replies stream a sentence at a time and each sentence is checked before it is sent (D10; `chatStream.ts`, `src/app/api/coach/route.ts`).
- Chat is limited to 5 attempts a minute and 50 a day per user, taken before any model call. The limiter lives in memory per server instance; the saved-message count in PostgreSQL is the backstop across instances.
- Every model call is logged with provider, prompt version, latency and outcome (`CoachEvent`).
- In demo mode (`COACH_DEMO_MODE=1`) each provider call stops after 8 seconds and real replies from the 30 October evaluation are served from `src/lib/coach/demoPlans.json` when the coach fails (D12).

![The quiz gives a rule-based starter plan; Personalize asks Groq, then Gemini; every plan passes the same verifier before it is saved](docs/img/report/coach-plan-path.png)

**Why the checks live in code.** In the 30 October evaluation a plan that looked right named exercises the library does not hold; only a check against the library caught it (`docs/COACH_EVAL.md`, round 2). CI replays that evaluation (`src/lib/coach/evalReplay.test.ts`). Decisions D1 to D49 are in `docs/ARCHITECTURE.md`, with research in `docs/RESEARCH.md`.

## 5. Features

| Feature                                                                                     | Meets                       | Owner                          | Evidence and one limit                                                                                     |
| ------------------------------------------------------------------------------------------- | --------------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| Verified email sign-in, password recovery, password reset that revokes sessions             | Advanced 1: authentication  | Shubham                        | `src/lib/auth`; PR #67. Needs working SMTP delivery                                                        |
| Four tiers (FREE, TRIAL, PRO, ADMIN) checked on the server with expiry                      | Advanced 1: authorization   | Shubham                        | `access-policy.ts`; PR #107. Admin promotion needs an operator command                                     |
| One-time seven-day trial, no card; a conditional update stops repeats                       | Extends advanced 1          | Shubham                        | `src/lib/auth`; PR #67. One trial per account                                                              |
| Stripe Checkout, customer portal, signed webhooks, access only after reconcile              | Extends advanced 1          | Shubham                        | `src/lib/billing`, `docs/BILLING.md`; PR #68. Test mode, no plan switching                                 |
| Quiz saving a profile and a plan in PostgreSQL                                              | Frontend, server, database  | Mohammad, Nabeegh (plan logic) | `src/app/onboarding`; PRs #39, #83, #97. Injury notes parse supported body areas only                      |
| Exercise library: 876 exercises, 30 with curated cues and common mistakes                   | PostgreSQL                  | Mohammad                       | `prisma/seed.ts`; PR #102. Other exercises carry the dataset's steps only                                  |
| Rule-based starter plan, hybrid week for running and both                                   | Server logic                | Nabeegh                        | `defaultPlan.ts`, `hybridWeek.ts`, `saveWeek.ts`; PRs #47, #54, #73. Gym plans only from the coach         |
| Today's session: log sets and runs, rest timer, finish                                      | Frontend and backend        | Mohammad                       | `src/app/session`; PR #39. No adding exercises mid-workout                                                 |
| Joint-aware substitutions and pain traffic light (0 to 2 repeat, 3 to 5 hold, 6 to 10 stop) | Extends session safety      | Mohammad                       | `jointSubstitutions.ts`, `painTrafficLight.ts`; PRs #121, #122. Curated mappings, not a medical assessment |
| Body map opening the exercise coach                                                         | Frontend, external API      | Mohammad                       | `BodyMap.tsx`; PR #70                                                                                      |
| Coach chat and "Personalize with the coach" behind verifier and guardrails                  | Advanced 2: external AI API | Nabeegh                        | section 4; PRs #53, #56, #99, #100, #101, #124, #127. Free model tiers rate-limit, so replies can be slow  |
| Progress page: two weekly streaks, calendar, muscle map                                     | Frontend, PostgreSQL        | Farnaz                         | `src/app/progress`; PR #114. Loads a year of workouts per visit                                            |
| Progress and form photos: resize, strip metadata, private R2, signed URL                    | Cloud storage               | Farnaz                         | `src/lib/photos`; PRs #109, #113. 1,000 photos per account; view links last 5 minutes                      |
| Body weight log and CSV and PDF exports, 60 second signed downloads                         | PostgreSQL, cloud storage   | Nabeegh                        | issue #16, D24, D33, D34. A weight entry can be replaced, not deleted; the report covers the current month |
| Navigation, light and dark theme                                                            | Responsive design           | Farnaz                         | PR #120                                                                                                    |
| Per-call coach log with token counts                                                        | Observability               | Shubham, Nabeegh               | `coachSink.ts`; PRs #108, #98                                                                              |

Checked on 4 December: #121, #122, #124, #127 and #98 are merged. Fatigue deload (#93), coach memory (#84) and personas (#80) are open issues and are not claimed. The "Why this plan" panel (`whyThisPlan.ts`, PR #88) is built and tested but no page shows it, so it is not counted. Row-by-row checks against the course requirements are in [docs/report/FEATURE_AUDIT.md](docs/report/FEATURE_AUDIT.md).

**Authentication and authorization (advanced feature 1).** Better Auth handles email and password registration, verification, sign-in, recovery and sign-out. Protected pages and actions take the user's identity from a verified server session and scope every personal record to it. Access tiers are checked against current database entitlements and expiry before protected work, never against a hidden button or a browser-supplied tier; an expired trial falls back to FREE. Stripe extends this: a success redirect grants nothing, and PRO access follows only from signed webhooks and a billing refresh that reconcile the subscription and the paid invoice. The app stores Stripe identifiers and access deadlines, not card details.

**External AI API (advanced feature 2).** The quiz saves a rule-based plan, so a new user always has a week to follow with no model call. "Personalize with the coach" asks the model for a gym plan built from the same profile and exercise library. Code checks the reply against the library, the user's equipment, painful muscles and joints and the requested days; only a passing plan replaces the current one, and the page says which happened. Chat is open to trial, pro and admin users, runs the safety screen before any model call and streams checked sentences. If both providers fail, a fixed message says the coach cannot answer and that planning and logging still work. PostgreSQL holds the profile, plan, conversation and each model call.

**Other integration.** The session page, Progress page and body map read PostgreSQL in Server Components and write through Server Actions that verify ownership. Photos are resized with sharp on the server, stripped of GPS data and stored in private R2; downloads go through a signed link after an ownership check.

## 6. User Guide

1. **Sign up.** Open `/sign-up`, enter a name, email and a 12 to 128 character password, then follow the verification link sent to the inbox and sign in. New accounts have FREE access. On `/account`, **Start free trial** gives seven days of coach access without a card.

   ![Sign-up form, captured 30 November 2026](docs/img/report/accounts-sign-up.png)

   ![Active trial with its expiry date](docs/img/report/accounts-trial-active.png)

2. **Take the quiz.** Open `/onboarding`. Choose a goal, training mode, experience, days per week and equipment, add optional injury notes, then **Save profile** to store the answers and generate a plan, and **View your plan**.

   ![Quiz with generic, unsaved answers](docs/img/user-guide-quiz.png)

   ![Plan name and scheduled day](docs/img/user-guide-plan.png)

3. **Personalize with the coach.** On Coach (trial, pro or admin), select **Personalize with the coach**. A message says whether the coach's plan passed every check or the current plan stays. It builds gym plans only. [TODO: Nabeegh: screenshot.]

4. **Ask the coach.** Type a question about the plan, or tap a muscle on the body map in the session screen. The reply streams in; if the coach cannot answer safely, a fixed message appears and nothing is lost. [TODO: Nabeegh: screenshot.]

5. **Log a session.** On Session, select **Start workout**, enter reps and weight and tap the checkmark for each set; the rest timer starts. Select **Finish workout** to save. To log a run, open **Progress**, then **Log a run**, and enter date, distance and time.

   ![Set-entry table](docs/img/user-guide-session.png)

   ![Log a run form and latest runs](docs/img/user-guide-runs.png)

6. **Progress, photos and exports.** **Progress** shows weekly streaks, a calendar (tap a day for its sets), the body map and the muscles trained this month. Log body weight with **Save weight**. Under **Photos**, choose Progress or Form photo, **Take photo** or **Choose File**, then **Upload photo**. Under **Account**, **Open Your data** offers CSV exports and the monthly PDF report.

   ![Streaks and calendar](docs/img/user-guide-progress.png)

   ![Muscles worked on the body map](docs/img/user-guide-progress-bodymap.png)

   ![Body weight form and chart](docs/img/user-guide-weight.png)

   ![Photo upload form (uploaded photos are not shown)](docs/img/user-guide-photo-upload.png)

   ![Your data page with exports](docs/img/user-guide-photo-saved.png)

   [TODO: Nabeegh: a saved-photo screenshot that shows no person; none exists in the repository.]

7. **Billing (test mode).** On `/account`, choose Monthly or Yearly and **Upgrade to PRO (test)**, pay with a Stripe sandbox card, then wait for billing status or select **Refresh billing status**. **Manage billing** opens the customer portal; cancellation at period end keeps PRO until the paid deadline.

   ![Stripe Sandbox Checkout at CA$10 per month](docs/img/report/accounts-stripe-checkout.png)

## 7. Development Guide

Prerequisites: Node.js 22.13 or newer (22.22.2 avoids npm engine warnings from locked test dependencies), npm, Git and Docker Desktop with Compose. Full steps are in `docs/LOCAL_DEVELOPMENT.md`.

1. **Clone and configure.** Clone, copy `.env.example` to `.env` (`cp` on macOS or Linux) and run `npm ci`. Set `BETTER_AUTH_SECRET` to `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and `BETTER_AUTH_URL=http://localhost:3000`. Never commit `.env`.
2. **Local email.** Run `docker run --rm --name fitnesscoach-mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit:latest`, set `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_SECURE=false` and `SMTP_FROM="FitnessCoach <noreply@fitnesscoach.local>"`. Verification mail appears at `http://localhost:8025`.
3. **Database and app.** The local `DATABASE_URL` is `postgresql://fitnesscoach:fitnesscoach@localhost:5432/fitnesscoach?schema=public`. Run:

```powershell
docker compose up -d
npx prisma migrate deploy
npm run db:seed
npm run dev
```

Migrations create 23 models; the seed loads 876 exercises from free-exercise-db with cues. Register at `/sign-up`, verify through Mailpit and open `/account`. No Stripe key is needed.

4. **Coach keys.** Set `GROQ_API_KEY` and `GEMINI_API_KEY`; `COACH_DEMO_MODE=1` and `GEMINI_MODEL=gemini-3.5-flash-lite` suit the demo.
5. **Cloud storage.** In Cloudflare R2, create a bucket with public access off and an Object Read and Write token limited to it. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET` in `.env` and in Vercel, then restart. Without them the photo screens say storage is not set up; tests use an in-memory store.
6. **Demo logins.** Setting `DEMO_PASSWORD` (12 to 128 characters) creates verified local logins for the four tiers when the seed runs; this never happens on Vercel.
7. **Optional Stripe.** Create one product with monthly and yearly prices, set `STRIPE_SECRET_KEY`, `STRIPE_MONTHLY_PRICE_ID` and `STRIPE_YEARLY_PRICE_ID`, run `stripe listen` with the events in `docs/BILLING.md` and set `STRIPE_WEBHOOK_SECRET` to the listener's `whsec_` secret, not a Dashboard endpoint secret. Configure the portal for payment-method updates and cancellation at period end, and turn off plan changes. Reaching Checkout alone does not verify payment reconciliation; follow the sandbox checks in `docs/BILLING.md`.

**Tests.** `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:integration` (needs `TEST_DATABASE_URL`; CI runs `npm run db:migrate:test`), `npm run build`, `npm run test:e2e`. CI runs all of them on every pull request. A fresh clone at `3c81182` passed setup, migrations, seed and signup through verification on 30 November ([evidence](docs/report/SETUP_VERIFICATION.md)).

**Credentials.** [TODO: Nabeegh: write "Credentials sent to TA" after the password-protected archive goes to the TA, Xindan Zhang.]

## 8. Deployment Information

Live URL: https://fitness-coach-psi-olive.vercel.app, on Vercel Hobby with Neon Free PostgreSQL in Washington D.C., beside Vercel's `iad1` functions. `vercel.json` runs `scripts/vercel-build.ts`, which checks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` name the same Neon branch, runs `prisma migrate deploy`, seeds the library with no demo logins and runs `next build` (D19). Each push to `main` redeploys production and applies migrations; each pull request gets a preview URL and its own Neon branch. Verification email is sent through Nodemailer with an SMTP provider (Resend) set in the Vercel environment.

Known limits: the free tiers of Groq, Gemini, Neon and Vercel rate-limit or cap usage, so the coach has a fallback chain and a demo mode. A coach streaming fault seen on the live app on 21 November was fixed in PR #124, merged on 22 November. [TODO: Nabeegh: one coach exchange on the live site, with its date.] The Stripe cancellation fix was merged on 3 December (#212) and deployed by Vercel; the live portal cancellation has not been repeated since.

## 9. AI Assistance and Verification (summary)

Four interactions, one per member, are in [`ai-session.md`](ai-session.md); the full log is [`docs/ai-session-full.md`](docs/ai-session-full.md).

- **Where AI helped.** Drafting and reviewing code and tests (the streaming route, verifier tests, repeated-set-save tests), reading library documentation, debugging and checking sources. The team made architecture choices from evidence in `docs/RESEARCH.md` and `docs/COACH_EVAL.md`, using AI to explore options.
- **A representative mistake.** On 21 November the live coach chat failed with `coach: stream failed unknown`. A first reading blamed the model providers. A local run showed both answering normally, and a throwaway route under `next dev` showed that `revalidatePath` throws inside a streamed response after the exchange was saved, so saved replies were reported as unsaved and each resend counted against the app's limit. The regression test failed on `main` before the fix (PR #124, issue #123).
- **How correctness was verified.** Tests first, shown failing where behaviour changes; type check, lint and Prettier; unit, integration (PostgreSQL) and end-to-end suites in CI on the pushed commit; and a separate reviewer reading each change without the author's reasoning. Model output is never trusted directly: the verifier and guardrails are code.
- **Limit.** AI-written tests that pass on the first run only pin existing behaviour (PR #128), so each pull request states which tests were red first.
- **Evaluation.** The coach was evaluated against criteria written before each run (`docs/COACH_EVAL.md`). On 30 October, Groq and Gemini each passed the verifier on the first reply for 10 of 10 profiles with a capped exercise list; Groq's median reply took 3.5 s and Gemini's 9.9 s, so Groq stayed the lead provider. With the whole library offered, the production chain passed on the first reply for 9 of 10 profiles, the threshold set beforehand, and CI replays those replies.
- **Each member.** Shubham used AI to find the files behind a missing cancellation notice and to add a failing test, then re-ran the sandbox flow and the billing tests. Farnaz used AI for review fixes and photo tests, then ran tests, lint and type check and tried large photos, non-image files and two tabs locally. Mohammad used AI to list quiz-schema edge cases, checked each against the schema and ran the focused and full tests.

## 10. Individual Contributions

Merged pull requests by author on 4 December 2026: Nabeegh 76, Mohammad 12, Shubham 11, Farnaz 9. Commits on `main`: Nabeegh 450, Mohammad 104, Shubham 52, Farnaz 19. Many of Nabeegh's commits are small documentation and review-fix commits, so the entries below name the work.

**Nabeegh.** Built the foundation: Prisma schema and migrations, exercise seed and CI (#2). Built the AI coach (#11): providers with fallback, plan verifier, rule-based starter plan, hybrid and running weeks (#47, #54, #73, #97), chat with guardrails (#53, #100), streaming (#56), demo mode (#99), target effort (#101), model-call record fields (#98), the streaming fix (#124), "Personalize with the coach" (#127), and the coach evaluation with its CI replay. On deployment, wrote the repository side: `vercel.json`, `scripts/vercel-build.ts` and the preview and database-branch setup (#61, D19). Wrote the architecture and research documents and proposal section 2, set up shadcn/ui (#77), the root error state (#74) and loading states, built body weight and exports, and reviewed teammates' pull requests.

**Shubham.** Built the accounts foundation: verified sign-in, password recovery, four access tiers and the one-time trial (#67), and Stripe sandbox subscriptions with the customer portal and signed-webhook reconciliation (#68). Connected the quiz and workout flow to verified users (#83), removed shared exercise-coach histories (#105), added entitlement guards and the persistent per-user plan limit (#107), user-owned coach-event storage (#108) and the guarded streamed chat endpoint (#119). Wrote the account, billing and storage guides and the PostgreSQL Docker setup (#27). During report verification, reproduced a missing cancellation notice; the fix is `325e6a1`, merged in #212.

**Mohammad.** Built the workout flow (#39), the interactive body map (#70), the curated exercise library and cues (#102) and a coach-chat tie-break fix (#115), and wrote the proposal motivation (#31). Built joint-aware substitutions and the pain traffic light (#121, #122). Set up the production Vercel deployment and the Neon integration on his own accounts, on a call with Nabeegh and Farnaz, including production and preview environment variables. Configured the Resend SMTP provider for verification email and recorded it in the report (commit `5f1b32c`).

**Farnaz.** Built progress tracking and cloud storage (#16). PR #109 added private photo storage on Cloudflare R2, with sharp resizing, metadata removal, signed viewing links and deletion that removes the file before the row. PR #110 added profile photos with a framing editor and protection against two tabs overwriting each other. PR #113 added the upload size limit and a browser test of photo shrinking. PR #114 added the Progress page and PR #120 the shared nav bar, one light and dark theme and the session body map. Farnaz also researched the nearby-gyms idea (#25) and recommended leaving it as future work.

## 11. Lessons Learned and Concluding Remarks

**Nabeegh.** A model proposes; it does not supply facts. Every number and exercise it names must be checked against something the code owns, and that check is the feature. The failure that mattered most, the 21 November chat fault, was ours and not the provider's, and was found only because I reproduced the cause instead of guessing it. Rate limits on three free services pushed the design to a fallback chain, a cached demo path and per-pull-request databases. Reviews took longer than code in the last two weeks; small pull requests with one issue each kept them possible. I would wire the end-to-end path (quiz, plan, log, chat) on the deployed app in the first week of November, not the third.

**Shubham.** I learned that account access depends on more than a successful sign-in or payment screen. Verification emails, trial expiry, subscription state and user ownership must agree across the interface, server and database. Stripe showed a scheduled cancellation while our account page did not, because the integration read one cancellation field and missed another. That taught me to compare real service responses with our assumptions even when tests pass. I would test the whole signup, verification, payment and cancellation journey earlier on a fresh setup and keep setup instructions current.

**Mohammad.** I learned that a feature can look feasible alone and reveal integration problems only when the full journey, from quiz to plan to logging, is connected. We completed that path later than ideal, which left less time to find bugs at the boundaries between the interface, database and session state. I would build a small end-to-end version earlier, with simple screens and rule-based plans, and test it on the deployed app while changes are cheap.

**Farnaz.** Testing the app as a user would found problems no unit test caught. On the live site I found no way to leave the account page after signing in, no dark mode on the session page and body-map muscles outside the body. Each fix was small, but only clicking through every page showed them. Working in a shared codebase taught me to read reviews carefully and to raise issues in other people's code with the owner. Next time I would walk through the live site on a phone much earlier, not mostly on localhost near the deadline.

## References

- FitnessCoach team. (2026, November 25). _Competitor review_ (`docs/COMPETITORS.md`).
- Future. (2026). _Future: Custom, 1-on-1 personal training_. https://future.co/
- Google. (2026, November 25). _Get started with the Google Health Coach_. Google Health Help. https://support.google.com/googlehealth/answer/16961408
- SensAI. (2026). _SensAI: Workout planner_. App Store. https://apps.apple.com/us/app/id6738963099
- Sperandei, S., Vieira, M. C., & Reis, A. C. (2016). _Adherence to physical activity in an unsupervised setting: Explanatory variables for high attrition rates among fitness center members_. https://doi.org/10.1016/j.jsams.2015.12.522
