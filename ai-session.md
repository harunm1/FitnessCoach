# AI session log

Required by the ECE1724 project handout: representative AI interactions, what was asked, what came back, and what the team did with it. This file holds four entries, one per member. Each is copied unchanged from our full log, [docs/ai-session-full.md](docs/ai-session-full.md), which has every entry we kept. Where each fits the handout: the session title is the heading, "Asked" is the prompt, "Got" is the AI response, and "Did with it" is what the team did with it.

## Nabeegh

### 22 November 2026, coach stream fix (#123, #124), Why this plan follow-ups (#126), Personalize with the coach (#58)

**Before asking:** Farnaz and Mohammad reported on 21 Nov that the coach on the live deploy showed the "can't answer" line above a reply, logged `coach: stream failed unknown`, and returned 429 after a few tries. I wanted the cause found before the freeze, not guessed: provider, keys, Vercel limits, or our own code.

**Asked:** To reproduce the failure locally with the deploy's provider order, trace where an error without a code could be thrown after a successful save, and write a regression test before any fix. Then to apply Mohammad's two #88 review follow-ups, and to build the #58 action in the order Shubham asked for on #51.

**Got:** Local probes showed Groq and Gemini answering normally. A throwaway route under `next dev` showed that `revalidatePath` throws `Invariant: static generation store missing` inside the response stream's `pull`, after the exchange is saved; the 429 was our own 5-a-minute chat limit. AI drafted the regression test (red on main), the one-line removal, the #88 changes with tests, and the #58 modules (a pure `personalizePlan` with injected steps, an input loader, the Server Action, a button) with tests written first.

**Did with it:** Checked the Next source for the invariant, ran each new test against main's code to see it fail, ran lint, typecheck and the full unit suite locally, and had a separate review agent read each change blind before pushing; its findings (a leaking console spy, a test that passed on main too) were fixed. The fix is in #124 for Shubham's review, the #88 follow-ups in #126 for Mohammad's, and the Personalize button is left for Mohammad to place on his plan screen.

## Shubham

### 1 December 2026, checking Stripe cancellation during report verification (issue #208)

**Before asking:** I read the report task and tried the sandbox billing flow myself. Checkout completed and the account showed PRO. After I canceled through the customer portal, Stripe showed the cancellation date, but the account page did not show a cancellation notice. I tried refreshing billing and compared the two screens, but I could not find the cause. I shared what I was seeing and asked AI for help understanding where the problem came from.

**Prompt (summary):** I canceled the subscription and refreshed billing, but the notice still does not appear. Which files handle this status, and what should I check to understand why Stripe and the account page disagree?

**AI Response:** AI identified the relevant files: `src/lib/billing/stripe.ts` reads the Stripe subscription, `service.ts` stores the billing state, `runtime.ts` supplies it to the account page, and `src/components/auth/billing-controls.tsx` displays the notice. A read-only sandbox check found that Stripe had set `cancel_at` to the subscription item's period-end timestamp while leaving `cancel_at_period_end` false. The gateway only read the boolean. AI added a regression test that failed on that case, then changed the mapping to recognize a matching cancellation timestamp too, without changing the paid-access calculation. Earlier guidance also needed correction: my installed Stripe CLI rejected a listener command without explicit event selection, so the report command was updated with `--events`.

**What Your Team Did With It:** I ran the local sandbox flow and supplied the screenshots, then checked the account again after the AI-assisted fix. It showed cancellation at the end of the paid period while keeping PRO through the paid deadline. I asked for the bug fix to be committed separately from the report. The original commit was reverted when the work moved to review; the fix on main is `325e6a1`, merged through #212. The final checks passed: 48 billing tests, typecheck, changed-file lint and formatting. A read-only database check also found five successfully processed webhook events. These checks establish the local result, not deployment or future renewal and expiry behavior. I used the observed results to revise the verification notes instead of accepting the initial explanation or claiming that reaching Checkout proved the whole billing flow.

## Farnaz

### 13 November 2026, review fixes for photos and profile photos (issues #16, #109, #110)

**Before asking:** Nabeegh reviewed #109 and #110 and left comments about upload size, ownership checks, error logging, photo limits, accessibility, and tests. I wanted to address the feedback while keeping uploads flexible for users.

**Asked:** How to address each review comment, including handling large phone photos under Vercel's 4.5 MB request limit and preventing two tabs from overwriting each other's profile photo.

**Got:** Implementation examples and suggestions for browser-side image resizing (up to 50 MB), ownership checks, error logging, a 1,000-photo limit with a paginated gallery, accessibility improvements, and handling changes across tabs. AI also generated tests, including photo editor interaction tests using jsdom and Testing Library.

**Did with it:** Reviewed the suggestions and implementation, decided to keep the upload and photo limits generous, and added notes to the page explaining them. Ran tests, lint, typecheck, and Prettier locally. Tested large photos, non-image files, error handling, and the two-tab case on localhost. Found and fixed an issue where an edit in one tab could overwrite a photo saved in another. Checked R2 for leftover files.

## Mohammad

### 31 October 2026, onboarding quiz validation edge cases

**Before asking:** the quiz schema already constrained training days to 1–7, goal and level to Prisma enums, equipment to the supported exercise-library values, and injury notes to 500 characters. The existing tests covered a valid form payload, missing equipment, and an out-of-range schedule, but not the boundaries or malformed values.

**Asked:** what edge cases should be added to `schema.test.ts` based on the current quiz schema.

**Got:** suggestions to test both valid day-count boundaries, invalid fractional and non-numeric day counts, unknown goal and level values, unsupported equipment, and injury notes at and over the length limit.

**Did with it:** checked each suggestion against the schema instead of treating the list as requirements, added the applicable cases, and ran the focused Vitest file. An initial test run exposed that Vitest did not resolve the schema's `@/` alias, so I changed that import to a relative path. The focused tests passed (11/11), and the full suite passed (12/12).
