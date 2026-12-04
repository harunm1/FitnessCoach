# FitnessCoach: final report (draft 2, 4 December 2026)

Draft of the `README.md` that is due Sunday 6 December 2026, 11:59 PM (required sections: [course requirements](../COURSE_PRESENTATION_REQUIREMENTS.md)). The limit is 5,000 words; this draft has the sections Nabeegh owns written and the others as skeletons with pointers to the evidence. Each owner replaces their `[TODO: owner]` blocks, keeping to the word budget in the last section. Facts are taken from the repository on `main` at c3a5f3c (4 December) and from the pull requests named; re-check counts and merge states before the final copy.

**Owners and dates (29 November).** Each owner has a GitHub issue that lists exactly what to write. Write a little each day, here on `main`, one commit per change, so nothing is left to the weekend. Drafts of every section by **Fri 4 Dec, 11:59pm**; Nabeegh assembles and cuts to length Sat 5 and Sun 6 Dec; everyone does a final read Sun 6 Dec before 6pm. The 5,000-word limit includes references. Screenshots go in `docs/img/report/` and must show on GitHub.

| Owner    | Sections                                                                                                                                                                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mohammad | 2 Motivation; 3 Objectives; 5 Features (quiz, session, library); 6 User Guide (quiz and plan, log a session); 10 own paragraph; 11 own lines; Video Demo (records it, link by Sat 5 Dec 11:59pm); live URL in 8                                                                        |
| Shubham  | 5 Features (accounts, tiers, billing), and checks every Features row against its course requirement; 6 User Guide (sign up, billing); 7 Development Guide steps for Better Auth, SMTP and Stripe; one `ai-session.md` entry; 10 own paragraph; 11 own lines; word count check on 5 Dec |
| Farnaz   | 5 Features (progress, photos, exports); 6 User Guide (progress and photos); 7 Development Guide steps for R2 storage; 10 own paragraph; 11 own lines                                                                                                                                   |
| Nabeegh  | 1, 4 (diagrams), coach features, 7 base and the TA email, 8, 9, `ai-session.md` selection, assembly and final cut                                                                                                                                                                      |

## Video Demo

The video demo can be accessed via [this link](https://drive.google.com/file/d/1CufkvrB7_6prBmX5YGTl7x68Zj4Z90YT/view?usp=sharing).

## 1. Team Information

| Name              | Student number | Email                              | GitHub                                                 |
| ----------------- | -------------- | ---------------------------------- | ------------------------------------------------------ |
| Mohammad Harun    | 1005235844     | mohammad.harun@mail.utoronto.ca    | [@harunm1](https://github.com/harunm1)                 |
| Farnaz Moayyedian | 1003849954     | farnaz.moayyedian@mail.utoronto.ca | [@farnazmn](https://github.com/farnazmn)               |
| Shubham Panchal   | 1012431067     | s.panchal@mail.utoronto.ca         | [@shubham2110-lab](https://github.com/shubham2110-lab) |
| Nabeegh Khan      | 1001388152     | nabeegh.khan@mail.utoronto.ca      | [@nabeegh-khan](https://github.com/nabeegh-khan)       |

Source: `README.md` team table. [TODO: each member: confirm your email is active.]

## 2. Motivation

Many people start exercise programs but struggle to sustain them. In a retrospective study of 5,240 first-time members at one fitness centre, 63% stopped paying before their third month, and fewer than 4% remained members for 12 months (Sperandei et al., 2016). This measures membership, not whether people stopped exercising, but shows how quickly unsupervised routines lose momentum. FitnessCoach serves beginners needing clear instruction and experienced exercisers seeking training adapted to their goals, schedule, equipment, injuries and feedback—without a personal trainer's cost.

Competitors address parts of this need: SensAI offers conversational coaching; Google Health Coach generates plans but requires a Fitbit or Pixel Watch; Fitbod focuses on strength; JuggernautAI adapts powerlifting; Future offers human coaching. FitnessCoach combines strength and running with body-map feedback. Code verifies each weekly plan because plausible AI output may be incomplete or inappropriate. With the user's plan and logged sessions as context, the coach can answer relevant questions and adapt guidance rather than give generic advice.

## 3. Objectives

A short quiz gives users a weekly gym, running or hybrid plan tailored to their goals, equipment, schedule and injuries. They log sessions and can ask the coach about their saved plan.

The technical objective is trustworthy, resilient coaching. Code verifies every plan before display, and service failures should not lose user data or leave the screen empty. We evaluated this through five objectives:

1. Complete the core path—quiz, plan, logged set and coach exchange—using integration and Playwright tests.
2. Run every coach- or rule-generated plan through the same verifier before display (`src/lib/coach/verify.ts`).
3. Preserve usability through retry, second-provider fallback and rule-based plans when providers fail (D6).
4. Enforce each user's access tier server-side on every request (`src/lib/auth/access-policy.ts`).
5. Build and test every pull request in CI (`.github/workflows/ci.yml`).

Source: proposal section 2.1; `docs/ARCHITECTURE.md`.

## 4. Technical Stack and Architecture

| Layer    | Choice                                                       | Why (decision in `docs/ARCHITECTURE.md`)                                                           |
| -------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| App      | Next.js 16 App Router, TypeScript, option A (full stack)     | One codebase; Server Components read, Server Actions write (D1)                                    |
| UI       | Tailwind CSS 4, shadcn/ui on Base UI                         | Component library with the app's own theme (D20)                                                   |
| Data     | PostgreSQL 16 with Prisma 7, 23 models                       | Relational plans, workouts and logs; migrations in `prisma/migrations` (D2)                        |
| Files    | Private Cloudflare R2 bucket (S3-compatible)                 | Photos stay private; only the key is stored in `ProgressPhoto`; read through short-lived URLs (D3) |
| Auth     | Better Auth, four access tiers                               | Verified email sign-in, tier checked on the server                                                 |
| AI       | Groq first, Gemini as fallback, rule-based plan if both fail | Chosen by a fixed-profile evaluation (D4, D6, `docs/COACH_EVAL.md`)                                |
| Payments | Stripe test mode                                             | Subscriptions and webhooks, optional for free and trial use                                        |
| Hosting  | Vercel Hobby and Neon Free                                   | Preview URL and database branch per pull request (D19)                                             |

![Architecture: a browser talks to one Next.js app on Vercel, which reads and writes PostgreSQL through Prisma, keeps photos in a private Cloudflare R2 bucket, and calls Stripe, email and the model providers](../img/report/architecture.png)

**Request path.** A page is a Server Component that reads through Prisma; a change (quiz, set, photo, subscription) is a Server Action that checks the session, validates input with a schema, and writes in PostgreSQL, using a transaction where several rows must agree (`src/lib/coach/saveWeek.ts` saves the profile and the whole week together). The only route handlers are the Better Auth endpoint, the Stripe webhook, the two signed-link downloads (photos and exports) and the streamed coach reply, because a stream or a file download cannot be a Server Action.

**The coach.** `src/lib/coach/providers.ts` is the only module that calls a plan or chat model. A reply is untrusted until code has checked it:

- A safety screen runs first on chat messages: a model check with our written policy and a 3 second limit, then a word list as the deterministic floor, then a short check-in naming 9-8-8 for distress wording (D15; `safetyScreen.ts`, `safetyModel.ts`, `guardrails.ts`).
- Plans pass `verify.ts`: every exercise id exists in the library, fits the user's equipment, avoids reported injury muscles and joints, appears once a day, and the number of days matches. The plan schema (`schema.ts`) requires a target effort of 6 to 9 on each exercise (D17). The quiz saves a rule-based plan, a program template that fits the answers or the starter plan from `defaultPlan.ts`, after the same check. "Personalize with the coach" then asks the model on request: a rejected plan is retried once with the problems listed, a provider failure goes to the second provider (D6), and the coach's plan is saved only if the verifier passed it; otherwise the current plan stays (`personalize.ts`, `generatePlan.ts`).
- Chat replies stream a sentence at a time and each sentence is checked before it is sent (D10; `chatStream.ts`, `src/app/api/coach/route.ts`). The exchange is saved to the user's conversation as it completes.
- Chat is limited to 5 attempts a minute and 50 a day per user, taken before any model call (`src/app/coach/limits.ts`, `src/lib/coach/attemptLimit.ts`); the limiter lives in memory on each server instance and the saved-message count in PostgreSQL is the backstop across instances.
- Every model call is logged with provider, prompt version, latency and outcome (`CoachEvent`, `src/lib/coach/coachLog.ts`).
- In demo mode (`COACH_DEMO_MODE=1`) each provider call stops after 8 seconds with no retry waits, and real replies from the 30 October evaluation are served from `src/lib/coach/demoPlans.json` when the coach fails (D12).

![How a plan is made: the quiz gives a rule-based starter plan, Personalize with the coach asks Groq and then Gemini, and every plan passes the same verifier before it is saved](../img/report/coach-plan-path.png)

**Why the checks live in code.** In the 30 October evaluation, a plan that "looked right" included exercise names the library does not hold; only a check against the library caught that (`docs/COACH_EVAL.md`, round 2). The same evaluation is replayed in CI (`src/lib/coach/evalReplay.test.ts`).

**Sources.** `docs/ARCHITECTURE.md` (decisions D1 to D49), `docs/RESEARCH.md`, `docs/COACH_EVAL.md`. Figures: `docs/img/report/architecture.svg` and `coach-plan-path.svg`.

## 5. Features

Each feature names its course requirement and its owner. [TODO: owner] blocks are for the person named; keep each to the budget shown.

| Feature                                                                                  | Meets                                                | Owner                                 | Evidence                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Verified sign-in, password recovery, four access tiers, one-time seven-day trial         | Advanced feature 1: authentication and authorization | Shubham                               | `src/lib/auth`, `docs/ACCOUNTS.md`; PRs #67, #107                                                                                               |
| Stripe test-mode subscriptions and webhooks                                              | Extends feature 1                                    | Shubham                               | `src/lib/billing`, `docs/BILLING.md`; PR #68                                                                                                    |
| Quiz (goal, days, equipment, level, injuries, training mode) saving a profile and a plan | Frontend, server, PostgreSQL                         | Mohammad (quiz), Nabeegh (plan logic) | `src/app/onboarding`, `src/components/QuizForm.tsx`; PRs #39, #83, #97                                                                          |
| Exercise library with curated cues and common mistakes                                   | PostgreSQL and in-session guidance                   | Mohammad                              | `prisma/seed.ts`, `prisma/exerciseCueData.ts`; PR #102                                                                                          |
| Starter plan by rule, hybrid week for running and both                                   | Server logic                                         | Nabeegh                               | `defaultPlan.ts`, `hybridWeek.ts`, `saveWeek.ts`; PRs #47, #54, #73                                                                             |
| Today's session: log sets and runs, rest timer, finish workout                           | Frontend and backend integration                     | Mohammad                              | `src/app/session`; PR #39                                                                                                                       |
| Joint-aware substitutions and pain traffic light (implemented on main)                   | Extends quiz and session safety                      | Mohammad                              | `src/lib/coach/jointSubstitutions.ts`, `src/lib/coach/painTrafficLight.ts`, `src/components/session/CheckInPanel.tsx`; merged PRs #121 and #122 |
| Body map opening the exercise coach                                                      | Frontend, external API                               | Mohammad                              | `src/components/BodyMap.tsx`, `bodyMapActions.ts`; PR #70                                                                                       |
| Coach chat and plan generation behind the verifier and guardrails                        | Advanced feature 2: external AI API                  | Nabeegh                               | section 4; PRs #53, #56, #99, #100, #101, #124, #127                                                                                            |
| "Why this plan" panel (checks passed, source, fallback)                                  | Explains advanced feature 2                          | Nabeegh                               | `whyThisPlan.ts`, `WhyThisPlan.tsx`; PR #88                                                                                                     |
| Per-call coach log and token counts                                                      | Observability                                        | Shubham, Nabeegh                      | `coachSink.ts`; PRs #108, #98                                                                                                                   |
| Progress page: streaks, calendar, muscle stats                                           | Frontend, PostgreSQL                                 | Farnaz                                | `src/app/progress`; PR #114                                                                                                                     |
| Progress photos: upload, resize, private storage, signed URL                             | Cloud storage                                        | Farnaz                                | `src/lib/photos`, `src/lib/storage`; PRs #109, #113                                                                                             |
| Navigation and light and dark theme                                                      | Responsive design                                    | Farnaz                                | PR #120                                                                                                                                         |

Status checked 4 December: personalization (#127), the coach stream fix (#124), the model-call record fields (#98), joint-aware substitutions (#121) and the pain traffic light (#122) are merged. Fatigue deload (#93), coach memory (#84) and personas (#80) remain open issues and are not claimed as features.

The [feature evidence audit](FEATURE_AUDIT.md) checks every row against the recorded course requirements and flags live-site verification gaps. Observability and theme switching support engineering quality; neither is a separate advanced feature. Stripe extends authentication, while the body-map coach and verifier support the external-AI feature.

**Accounts.** Better Auth provides email/password registration, email verification, sign-in, password recovery and sign-out. Protected pages and actions derive the user's identity from a verified server session and scope personal records to that identity. This supports the authentication and authorization advanced feature and connects the account interface to PostgreSQL. Password resets revoke existing sessions. A limitation is dependence on working SMTP delivery: users cannot finish verification without receiving their email, although they can request another verification message.

**Access tiers.** FREE accounts can use the quiz, default plans and tracking; active TRIAL and PRO accounts also receive coach access, while ADMIN adds content-management permissions. Server helpers check current database entitlements and expiry before protected work, rather than trusting a hidden button or a browser-supplied tier. This implements authorization within the authentication advanced feature. Expired access falls back to an eligible remaining trial or FREE. A limitation is that administrator promotion requires an operator command; there is no public administration interface for assigning roles.

**One-time trial.** A verified, eligible FREE user starts a seven-day coach trial from the account page without providing a card. Signup does not start the countdown. A conditional database update prevents repeated or concurrent requests from extending it, and the retained expiry prevents reuse. Access checks enforce expiry immediately without a scheduled job. This extends the authentication and authorization feature through a time-limited entitlement backed by PostgreSQL. The limitation is deliberate: each account receives one trial, and it cannot be restarted after expiry.

**Stripe test billing.** Hosted Stripe Checkout offers configured monthly and yearly PRO subscriptions, while the customer portal handles payment-method updates and cancellation. Signed webhooks and account refresh reconcile current subscription and paid-invoice information before granting access; a success redirect alone grants nothing. This extends account authorization through an external service and database-backed billing state. The application stores Stripe identifiers and access deadlines rather than card details. Limitations are test-mode payments only, no plan switching or proration, and disabled billing changes when demo restrictions apply.

**Quiz.** The onboarding quiz collects a user's goal, training mode, experience, days available, equipment, and optional injury or movement-avoidance notes. Its live preview shows how goals, mode and schedule shape the weekly split. On submission, a Server Action validates the answers, saves the profile and creates a corresponding plan in PostgreSQL. This connects the frontend, server and database while supplying structured context for plan generation. One limitation is that injury parsing recognizes mapped body areas only; it is not a medical assessment and may miss unfamiliar wording.

**Today's session.** The Session page presents the next plan day; users start or resume it, record reps and weight for each set, and use the per-exercise rest timer. Finishing a workout stores its completion and duration. Runs can be logged separately from Progress with a date, distance and time. Server Actions check ownership and persist workout data to PostgreSQL, demonstrating frontend-to-backend integration. One limitation is that a session follows its active plan: users cannot add extra exercises during the workout.

**Exercise library.** The seed loads 876 exercises from a public dataset into PostgreSQL with equipment, muscle and instruction data, then adds custom cues and common mistakes to 30 curated movements. Plan generation checks exercise IDs against this catalog, while workout cards surface its guidance, connecting stored content to the coaching flow. This supports the database and user-guidance requirements. One limitation is uneven coverage: only the curated subset has custom cues; other entries rely on source instructions or fallback text.

**Joint-aware substitutions and pain traffic light.** Quiz injury notes are checked for supported joints. Plan generation avoids mapped exercises that involve a reported joint, substituting a same-pattern option when available. During workouts, users can report pain or soreness; scores of 0–2 are "repeat," 3–5 "hold," and 6–10 "stop." A stop-range score is saved and blocks further sets for that exercise. This connects user-reported context to plan choices and session feedback. Limitation: joint mappings are curated and pain thresholds are conservative, not a medical assessment.

**Progress page.** The Progress page shows two weekly streaks (weeks with any workout, and weeks that met the plan's goal), a calendar of finished workouts where tapping a day opens its sets and runs, and a body map with a list of the muscles trained that month. Everything is read on the server from the user's own workouts in PostgreSQL, using Toronto time for dates. A Server Component reads the data straight from PostgreSQL and renders the page, which connects the frontend, server and database. Limitation: it loads a year of finished workouts on every visit, which is fine at our size but would need a lighter query for heavy users.

**Progress photos.** Users upload a progress or form photo, or take one with the phone camera, with an optional weight and note, and an exercise for form photos. The browser shrinks large photos, then a Server Action resizes them with sharp and removes GPS and other metadata before saving the file to a private Cloudflare R2 bucket. PostgreSQL stores only the file key with the photo's record, meeting the cloud storage requirement. Photos are shown through signed links that expire after 5 minutes, and downloads through links that last 60 seconds. Limitation: each account can keep up to 1,000 photos.

**Coach plans.** The quiz saves a rule-based plan (a fitting program template or the starter plan), so a new user always has a week to follow with no model call. On the Coach page, "Personalize with the coach" asks the model for a gym plan built from the same profile and exercise library. Code checks the reply against the library, the user's equipment, muscles and joints reported as painful, and the requested days; only a plan that passes replaces the current one, and the page says which happened. This is the external-AI advanced feature, with PostgreSQL holding the profile, plan and each model call. Limitation: personalization writes gym plans only, and each request is rate-limited.

**Coach chat.** Trial, pro and admin users ask questions about their plan and logged sessions. A safety screen runs before any model call, the reply streams a sentence at a time, and each sentence is checked before it is sent. If both providers fail, a fixed message says the coach cannot answer and that the plan and logging still work. Limitation: the free model tiers rate-limit, so replies can be slow or fall back at busy times.

**Why this plan.** The rows and panel that explain a plan (checks passed, source, fallback) are built and tested (`whyThisPlan.ts`, `WhyThisPlan.tsx`, PR #88), but no page shows the panel in this build, so it is not counted as a delivered feature.

**Body weight and exports** (built by Nabeegh under #16, D24, D33 and D34). The Progress page logs body weight, one entry per day, and charts the last year. On Your data, users export their workout history or coach conversations as CSV, or make a monthly report as PDF; each file is made on the server, stored in R2 and recorded in a `DataExport` row, and downloads go through a signed link that lasts 60 seconds, after an ownership check. Limitation: a weight entry can only be replaced, not deleted, and the report covers only the current month.

## 6. User Guide

Screenshots go in `docs/img/` and are linked here. Nabeegh writes the coach parts; owners write theirs.

1. **Sign up and sign in.** Open `/sign-up`, enter your name and email, choose a 12–128-character password, confirm it and select **Create account**. Follow the verification link sent to your inbox, then sign in at `/sign-in` and open `/account`. If needed, request another verification email from `/verify-email`; **Forgot password?** starts password recovery. New accounts have FREE access. On `/account`, an eligible user can select **Start free trial** for seven days of coach access without a card. Signup does not start the trial, and an expired trial cannot be restarted.

   ![Live FitnessCoach signup form, captured 30 November 2026 without personal information](../img/report/accounts-sign-up.png)

   ![Verification email received by the test user, with its verification link obscured](../img/report/accounts-verification-email.png)

   ![Verification screen offering another email if the first does not arrive](../img/report/accounts-resend-verification.png)

   ![Email verification success message before sign-in](../img/report/accounts-email-verified.png)

   ![Verified FREE account with the option to start a seven-day trial](../img/report/accounts-verified-account.png)

   ![Active TRIAL account showing its expiry date and seven days remaining](../img/report/accounts-trial-active.png)

   Screenshots supplied by Shubham show email verification, a verified FREE account and an activated seven-day trial; names, email addresses and the verification link are obscured. These are user-supplied walkthrough evidence, not an independently repeated authenticated test.

2. **Take the quiz and read your plan.** Open `/onboarding`, or choose **Go to quiz** on Session if you have no plan; otherwise choose **Edit profile** from Session. Choose a goal, training mode (strength, running or both), experience level, days available per week and equipment. Goal, mode and schedule shape the plan split, shown in the live preview; experience sets the plan level, while equipment and optional injury or movement-avoidance notes may restrict exercise selection. Select **Save profile** to save your answers and generate a plan. The success message links to **View your plan**, which opens Session with the upcoming day and its exercises, sets and reps. If that workout is already in progress, Session resumes it. The quiz image uses generic, unsaved answers; the plan image omits account identity.

   ![Quiz fields with generic, unsaved example answers](../img/user-guide-quiz.png)

   ![Plan name and scheduled day in an active workout, with account identity omitted](../img/user-guide-plan.png)

3. **Personalize with the coach.** Open Coach (trial, pro or admin accounts) and select **Personalize with the coach**. The button shows that it is working, then a message says the coach wrote a new plan that passed every check, or that your current plan stays. Open Session to see the plan. The button appears once the quiz has been saved; it builds gym plans only, so a non-gym profile gets a message and keeps its current plan. Screenshot: [TODO: Nabeegh].

4. **Log a session.** On Session, select **Start workout** (or **Start next workout**). For each strength exercise, enter reps and weight if applicable, then tap the row's checkmark (**Log set 1**, **Log set 2**, and so on). The saved set appears in the table and starts that exercise's rest countdown; you can pause or adjust the timer. When finished, tap **Finish workout** in the fixed bottom bar to save completion and duration. Log a run separately: open **Progress** → **Log a run**, enter the date, distance and time (`h:mm:ss`), optionally add effort and a note, then select **Save run**. If the next planned day is a run, the entry completes that day. A manually logged run does not use **Finish workout**.

   ![Set-entry table for a workout exercise](../img/user-guide-session.png)

5. **Ask the coach.** Open Coach (trial, pro or admin accounts), type a question about your plan, or tap a muscle on the body map in the session screen. The reply streams in; if the coach cannot answer safely, a fixed message appears instead and nothing is lost. Free accounts see a message that the coach needs the trial. Screenshot: [TODO: Nabeegh].

6. **Progress and photos.** Open **Progress** from the nav bar. The top shows your weekly streaks and a calendar of finished workouts; tap a day to see its sets and runs. Below it, the body map and list show which muscles you trained this month. Runs you log (step 4) appear under **Latest runs** with their pace. To log your weight, choose the day, enter your weight and choose **Save weight**; the chart updates. Open **Photos**, choose **Progress photo** or **Form photo** (a form photo can name its exercise), then **Take photo** or **Choose File**, add an optional weight and note, and choose **Upload photo**. Tap a photo to see it full size or download it. To export your data, open **Account**, then **Open Your data**, and choose a CSV export or **Make the monthly report (PDF)**; it appears under **Your exports** with a **Download** link. Photos and exports are stored privately in R2, and only their keys are saved in the database.

   ![Weekly streaks and the workout calendar with one day opened](../img/user-guide-progress.png)

   ![Muscles worked this month on the body map](../img/user-guide-progress-bodymap.png)

   ![How many workouts trained each muscle this month](../img/user-guide-progress-muscles.png)

   ![Log a run form and the latest runs with pace](../img/user-guide-runs.png)

   ![Body weight form and chart](../img/user-guide-weight.png)

   ![Photo upload form](../img/user-guide-photo-upload.png)

   ![A saved form photo](../img/user-guide-photo-saved.png)

   ![Your data page with export buttons and past exports](../img/user-guide-exports.png)

7. **Billing (test mode).** When billing is enabled, open `/account`, choose Monthly or Yearly and select **Upgrade to PRO (test)**. Check the recurring amount and interval on Stripe Checkout; use a sandbox card, never a real card. After returning, wait for verified billing status or select **Refresh billing status**. Canceling Checkout does not upgrade access. **Manage billing** opens the customer portal for payment-method changes or cancellation; cancellation at period end retains PRO until the displayed paid deadline. If the account says billing changes are disabled for the demo, checkout is unavailable there.

   ![Stripe Sandbox Checkout for FitnessCoach PRO at CA$10 per month, with no personal payment information visible](../img/report/accounts-stripe-checkout.png)

   Shubham subsequently supplied evidence of a paid sandbox invoice, PRO activation and portal cancellation. After a local cancellation-field mapping fix, the account displayed cancellation at period end while retaining paid access. This local follow-up does not establish that the fix is deployed.

## 7. Development Guide

Prerequisites: Node.js 22.22.2 or newer within Node 22 (the locked browser-test dependencies require this minimum), npm, Git and running Docker Desktop with Compose. Full steps are in `docs/LOCAL_DEVELOPMENT.md`; this is the short path.

1. **Fresh clone and environment.** Clone the repository, enter its directory, copy `.env.example` to `.env` once, and run `npm ci`. Preserve an existing `.env`; never commit it. Generate `BETTER_AUTH_SECRET` with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` and set `BETTER_AUTH_URL=http://localhost:3000`. Use that exact origin; public origins require HTTPS.
2. **Local email.** In a separate terminal run `docker run --rm --name fitnesscoach-mailpit -p 1025:1025 -p 8025:8025 axllent/mailpit:latest`. Set `SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_SECURE=false` and `SMTP_FROM="FitnessCoach <noreply@fitnesscoach.local>"`; leave `SMTP_USER` and `SMTP_PASSWORD` blank. Read verification/reset messages at `http://localhost:8025`. Mailpit captures mail locally instead of delivering to real inboxes.
3. **Database and application.** Start PostgreSQL with the first command below, wait until `docker compose ps` reports it healthy, then run the remaining commands. Register at `/sign-up`, follow the Mailpit verification link, sign in and open `/account`. Check FREE access and activate the optional one-time trial. Restart the app after environment changes. These steps need no Stripe credentials.

```powershell
docker compose up -d
docker compose ps
npx prisma migrate deploy
npm run db:seed
npm run dev
```

On macOS or Linux use `cp .env.example .env`. The expected local `DATABASE_URL` is `postgresql://fitnesscoach:fitnesscoach@localhost:5432/fitnesscoach?schema=public`.

4. **Optional Stripe sandbox.** Create one product with monthly and yearly fixed recurring prices in the same sandbox. Set `STRIPE_SECRET_KEY=sk_test_...`, `STRIPE_MONTHLY_PRICE_ID=price_...` and `STRIPE_YEARLY_PRICE_ID=price_...`; retain `STRIPE_PRICE_ID` only for legacy subscriptions. Run `stripe login`, then `stripe listen --forward-to localhost:3000/api/stripe/webhook --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,customer.subscription.paused,customer.subscription.resumed,invoice.paid,invoice.payment_failed,invoice.payment_action_required,invoice.voided,invoice.marked_uncollectible` in another terminal and set `STRIPE_WEBHOOK_SECRET` to that listener's `whsec_...` secret, not a Dashboard endpoint secret. Configure the default portal for payment-method updates, invoice history and cancellation at period end; disable plan/quantity changes. Restart the app. Follow `docs/BILLING.md` for event/version details and sandbox payment, return-to-PRO and portal checks; reaching Checkout alone does not verify payment reconciliation. No publishable key is required for hosted Checkout.

**Setup verification (30 November to 1 December).** A fresh local clone at `3c81182` installed dependencies, applied all 23 migrations and seeded 876 exercises. A browser walkthrough passed signup, Mailpit delivery, verification, sign-in, FREE status and trial activation using an isolated database and alternate local ports. Node 22.20.0 completed this check but produced dependency-engine warnings; use the supported minimum above. On 1 December, Shubham supplied sandbox payment and portal-cancellation evidence, then confirmed the local app displayed cancellation at period end while retaining PRO. This check exposed a cancellation-field mapping bug; its tested fix remains separate from this documentation. A read-only database check confirmed five successfully processed webhook events, including invoice payment, Checkout completion and subscription updates. See [setup verification evidence](SETUP_VERIFICATION.md).

**Environment (`.env.example` lists most names; `COACH_DEMO_MODE` and `GEMINI_MODEL` are documented in `README.md`, Coach keys).** `DATABASE_URL`; `BETTER_AUTH_SECRET` (32 or more characters) and `BETTER_AUTH_URL`; `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM` (Mailpit works locally); `GROQ_API_KEY`, `GEMINI_API_KEY`, optional `COACH_PROVIDER`, `COACH_DEMO_MODE=1` and `GEMINI_MODEL=gemini-3.5-flash-lite` for the demo; `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` for photos; Stripe keys and price ids as in `docs/BILLING.md`. Optional local demo logins for the four tiers are created when `DEMO_PASSWORD` is set (never on Vercel).

**Database.** `prisma/schema.prisma` and `prisma/migrations` define the data model; `npm run db:seed` loads the exercise library (free-exercise-db) with cues and common mistakes for the most used exercises. Ordinary setup applies committed migrations; do not reset an existing database or remove its volume.

**Cloud storage.**

1. In the Cloudflare dashboard, open R2 and create a bucket. Leave public access off.
2. Under Manage R2 API Tokens, create a token with Object Read and Write, limited to that bucket.
3. Put the account ID, access key ID, secret access key and bucket name in `.env` as `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET`, and add the same four in Vercel.
4. Restart `npm run dev`. Local runs use the same bucket, and tests use an in-memory store, so they need no keys.
   Without these variables the photo screens say that photo storage is not set up.

**Tests.** `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm test` (unit), `npm run test:integration` (needs `TEST_DATABASE_URL`; CI creates it with `npm run db:migrate:test`), `npm run build`, `npm run test:e2e` (Playwright). CI runs all of them on every pull request.

**Credentials.** [TODO: Nabeegh, on 5 Dec] State "Credentials sent to TA" after sending the password-protected archive (Groq, Gemini, R2, SMTP and Stripe test keys) to the TA, with the password in a second email.

## 8. Deployment Information

Live URL: https://fitness-coach-psi-olive.vercel.app (Vercel Hobby, owned by Mohammad's account; Neon Free PostgreSQL in Washington D.C. next to Vercel's `iad1` functions). `vercel.json` sets the build command to `scripts/vercel-build.ts`, which checks that `DATABASE_URL` and `DATABASE_URL_UNPOOLED` point at the same Neon branch, runs `prisma migrate deploy`, seeds the exercise library (with no demo logins), and runs `next build`. Each push to `main` redeploys production and applies new migrations; each pull request gets a preview URL and its own Neon branch. Environment variables and the one-time setup are in `README.md` "Deploy" (D19). Sources checked on 5 and 20 November 2026 are listed under D19.

Known limits at the time of this draft: the free tiers of Groq, Gemini, Neon and Vercel rate-limit or cap usage, which is why the coach has a fallback chain and a demo mode; sign-up sends verification email through Resend using Nodemailer; a coach streaming fault seen on the live app on 21 November was found and fixed in PR #124, merged 22 November [TODO: Nabeegh: one coach exchange on the live site, with the date].

## 9. AI Assistance and Verification (summary)

Four representative interactions, one per member, are in [`ai-session.md`](../../ai-session.md); the full log is [`docs/ai-session-full.md`](../ai-session-full.md). This is the summary.

- **Where AI helped.** Drafting and reviewing code and tests (for example the streaming route, the verifier tests and the repeated-set-save tests), reading library documentation, debugging, and checking sources for the research notes. Architecture choices were made by the team from evidence in `docs/RESEARCH.md` and `docs/COACH_EVAL.md`, with AI used to explore options.
- **A representative mistake.** On 21 November the live coach chat failed with `coach: stream failed unknown` and then a rate-limit message. A first reading pointed at the model providers and their keys. A local run with the deployed provider order showed both answering normally, and a throwaway route under `next dev` showed that `revalidatePath` throws inside a streamed response after the exchange was saved, so saved replies were reported as unsaved and each resend counted against the app's own limit. The regression test failed on `main` before the fix (PR #124, issue #123).
- **How correctness was verified.** Tests first and shown failing where behaviour changes; type check, lint and Prettier; unit, integration (PostgreSQL) and end-to-end suites in CI on the pushed commit; and a separate reviewer reading each change without seeing the author's reasoning, with its findings fixed before merge. Model outputs are never trusted directly: the verifier and guardrails are code.
- **Limits.** AI-written tests that pass on the first run prove behaviour that already existed (as with the repeated-set-save tests in PR #128), so each pull request says which tests were red first and which pin existing behaviour.

[TODO: Mohammad, Shubham, Farnaz: one sentence each on your own use of AI tools and how you checked the result, so this section speaks for all four.]

## 10. Individual Contributions

Merged pull requests by author on 4 December 2026 (`gh pr list --state merged`): Nabeegh 76, Mohammad 12, Shubham 11, Farnaz 9; commits on `main` (`git shortlog -sn`): Nabeegh 450, Mohammad 104, Shubham 52, Farnaz 19. Commit counts are not the measure: many of Nabeegh's commits are small documentation, review-fix and merge commits, and the grading looks at the work, so the entries below name the work.

**Nabeegh.** Foundation: Prisma schema and migrations, exercise seed, CI pipeline (#2). The AI coach (#11): providers with fallback, plan verifier, rule-based starter plan, hybrid and running weeks (#47, #54, #73, #97), chat with guardrails (#53, #100), sentence-by-sentence streaming (#56), demo mode and cached plans (#99), target effort per exercise (#101), "Why this plan" (#88), coach model-call record fields (#98), the streaming fix (#124), "Personalize with the coach" (#127), the coach evaluation and its CI replay (`docs/COACH_EVAL.md`). Deployment: Vercel and Neon configuration and the production build script (#61, D19). Architecture and research documents (`docs/ARCHITECTURE.md`, `docs/RESEARCH.md`), proposal section 2, shadcn/ui setup (#77), the root error state (#74) and loading states inside pages (D16). Reviews of teammates' pull requests, including #121 and #122.

**Shubham.** Built the accounts foundation: verified email/password sign-in, password recovery, account screens, four access tiers and the one-time seven-day trial (#67). Added Stripe sandbox subscriptions, hosted Checkout, the customer portal and signed-webhook reconciliation for paid access (#68). Connected the existing quiz and workout flow to verified users and isolated their records (#83), then removed shared exercise-coach chat histories (#105). Implemented fresh entitlement guards and the persistent per-user plan-request limit (#107). Added user-owned coach-event storage with privacy-conscious field mapping (#108), and connected the existing streaming coach library to a guarded HTTP endpoint and client interface (#119); provider generation and plan verification remained in the coach owner's work. Wrote account, billing, access and storage setup/testing guides, contributed PostgreSQL Docker setup (#27), and added regression coverage across these changes. During final-report verification, reproduced a missing cancellation notice and verified the tested local fix (`56d302b`); deployment remains separate.

**Mohammad.** Built today's workout flow (#39), interactive body map (#70), curated exercise library and exercise cues (#102), and a coach-chat tie-break fix (#115); wrote the proposal motivation (#31). Developed the joint-aware substitution and pain traffic-light work in PRs #121 and #122. Set up the production Vercel deployment and its Neon database integration (D19), including environment configuration for production and preview deployments. Configured Resend for verification-email delivery through Nodemailer. Together, this work covers workout interactions, injury-aware plan/session feedback, and the infrastructure and email service needed to run the app.

**Farnaz.** I built progress tracking and cloud storage (#16). PR #109 added private photo storage on Cloudflare R2: uploads resized and stripped of metadata with sharp, signed viewing links, and deletion that removes the file before the row. PR #110 added profile photos with a framing editor and protection against two tabs overwriting each other. PR #113 followed up on review with the upload size limit and a browser test proving large photos are shrunk. PR #114 added the Progress page: weekly streaks, a workout calendar, a muscle map and the latest photos. PR #120 added the shared nav bar, one light and dark theme across the app, and the session body map redrawn on the progress page's diagram. I also researched the nearby-gyms idea (#25) and recommended leaving it as future work.

## 11. Lessons Learned and Concluding Remarks

**Nabeegh.** A model is a source of proposals, not of facts: every number and every exercise it names has to be checked against something the code owns, and that check is the feature. The failure that mattered most (the 21 November chat fault) was ours, not the provider's, and was only found because the cause was reproduced instead of guessed. Free tiers shape the design: rate limits on three services pushed us to a fallback chain, a cached demo path and per-pull-request databases. Reviews took longer than code in the last two weeks; small pull requests, one issue each, kept them possible. What we would do differently: wire the end-to-end path (quiz, plan, log, chat) on the deployed app in the first week of November, not the third.

**Shubham.** I learned that account access depends on more than a successful sign-in or payment screen. Verification emails, trial expiry, subscription state and user ownership must agree across the interface, server and database. During report verification, Stripe showed a scheduled cancellation while our account page did not; the integration read one cancellation field but missed another. That taught me to compare real service responses with our assumptions, even when automated tests pass. I would test the complete signup, verification, payment and cancellation journey earlier on a fresh setup, then add regression tests for differences found. I would also keep setup instructions current as dependencies and tools change.

**Mohammad.** I learned that a feature can look feasible in isolation but reveal integration problems only when a full user journey is connected—from quiz to plan to logging. Because we completed that core path later than ideal, there was less time to discover bugs at boundaries between the UI, database and session state. I would build a small end-to-end version earlier, using simple screens and rule-based plans, then test it on the deployed app. That would expose feasibility and integration issues while changes are still cheap, leaving later weeks for reliability, polish and optional features.

**Farnaz.** Testing the app the way a user would found problems no unit test caught. Using the live site, I found there was no way to leave the account page after signing in, the session page had no dark mode, and the session body map's muscles sat outside the body, plus a few smaller issues. Each fix was small, but only clicking through every page showed them. Working on a shared codebase also taught me to read reviews carefully and to raise issues in other people's code with the owner rather than change it myself. Next time, I would walk through the live site on a phone much earlier, not mostly on localhost near the deadline.

## Word budget (delete before submitting)

| Section                        | Owner                                   | Target words              |
| ------------------------------ | --------------------------------------- | ------------------------- |
| Team, Video                    | all                                     | 100                       |
| Motivation                     | Mohammad                                | 150                       |
| Objectives                     | Nabeegh                                 | 200                       |
| Stack and architecture         | Nabeegh                                 | 900                       |
| Features                       | all                                     | 700                       |
| User guide                     | all                                     | 500                       |
| Development guide              | Nabeegh                                 | 450                       |
| Deployment                     | Nabeegh                                 | 250                       |
| AI assistance and verification | Nabeegh, each member adds two sentences | 400                       |
| Individual contributions       | each own, about 150 each                | 600                       |
| Lessons and conclusion         | each member                             | 500                       |
| Total                          |                                         | about 4,750 (limit 5,000) |
