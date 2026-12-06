# Clean-clone setup verification for #208

Run on 30 November 2026 from a fresh local Git clone at `3c81182`. The clone had its own installed dependencies, generated auth secret and `.env` created from `.env.example`. No existing application secrets were copied. The report instructions were being edited in the original workspace, so their wording was not yet committed in the clone.

## Environment

- Windows PowerShell, Node 22.20.0, npm 10.9.3 and installed Chrome controlled through Playwright.
- Separate PostgreSQL 16 Alpine container: localhost port 15433, database `fitnesscoach_report208`.
- Separate Mailpit container: SMTP port 11025 and inbox HTTP port 18025.
- Next.js development server: localhost port 13008, matched by `BETTER_AUTH_URL` and email links.
- These alternate ports avoided the existing application's services. No development or production database was migrated or seeded.

## Results

| Step                                                | Result                                                                                                                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`, including Prisma client generation        | Passed. Node engine warnings appeared because several locked test dependencies require Node 22.22.2 or newer; the report now recommends that minimum within Node 22. |
| Fresh-database `prisma migrate deploy`              | All 23 committed migrations applied successfully.                                                                                                                    |
| `npm run db:seed`                                   | 876 exercises seeded, including 30 with cues and common mistakes.                                                                                                    |
| `npm run dev -- --port 13008`                       | Started successfully.                                                                                                                                                |
| Browser signup with a generated local test identity | Reached the verification screen.                                                                                                                                     |
| Mailpit inbox and verification link                 | Email captured locally; following its link displayed the verification success message. No real email was sent.                                                       |
| Browser sign-in                                     | Reached `/account` showing FREE access.                                                                                                                              |
| Trial activation                                    | Clicking **Start free trial** changed the displayed tier to TRIAL.                                                                                                   |

## Limits and remaining verification

This was a focused development-setup walkthrough, not a full unit, integration or browser-suite run. It did not test password recovery, actual trial expiry or concurrency. The npm installation also reported 13 dependency advisories; no dependencies were changed as part of this documentation task.

The clean clone deliberately had no sandbox key, prices or listener secret during the 30 November run. Stripe verification continued separately in the main local workspace on 1 December, as described below; it was not part of the original automated clean-clone walkthrough.

The temporary app and the two verification containers were stopped after the original check. The containers and clone were retained; the containers were restarted on 1 December for the user's local follow-up.

## Stripe follow-up, 1 December

- Shubham exercised the sandbox flow and supplied screenshots of an active monthly PRO account, a paid CA$10 sandbox invoice and customer-portal cancellation scheduled for 1 January 2027.
- The first app screenshot did not show the scheduled cancellation after refresh. A read-only sandbox inspection confirmed an active subscription whose `cancel_at` equaled its item's `current_period_end`, while `cancel_at_period_end` was false. The gateway had only read the boolean.
- A regression test failed before the fix. The gateway now recognizes that matching cancellation timestamp as well as the existing boolean. The fix preserves the paid-access calculation. All 50 targeted billing tests, changed-file lint and formatting passed; typecheck passed in the clean clone with the patch applied.
- A subsequent user-supplied local screenshot displayed **Cancels at the end of the paid period**, retained PRO and showed a paid deadline of 1 January 2027 at 8:43 AM. This demonstrates the local cancellation notice after reconciliation, not deployment of the fix.
- The installed CLI required explicit event selection. The report command now includes `--events` matching the application's supported billing events. A listener WebSocket disconnect was reported earlier. A later read-only database check confirmed five successfully processed events: `invoice.paid`, `customer.subscription.created`, `checkout.session.completed` and two `customer.subscription.updated` events, recorded on 1 December between 18:43:40 and 18:44:01 UTC. The handler validates the signature before processing, and the service records these rows only after successful processing. The stored billing state also had `cancelAtPeriodEnd=true`. HTTP response logs were not captured; this verifies application-side processing rather than claiming a captured listener status.
- Local signup initially failed with database authentication error `28P01`. The existing database was preserved; the main workspace was pointed to the isolated database on port 15433 and Mailpit on SMTP port 11025 (inbox port 18025). The user then continued the local account walkthrough. These alternate settings differ from the report's default-port instructions.
- Missing R2 settings produced profile-photo warnings, but the account page and billing refresh returned HTTP 200. Cloud storage setup and photo verification remain outside this accounts/billing walkthrough.

The documentation now has clean-clone account-setup evidence and a separate user-performed Stripe sandbox follow-up. Renewal, payment-failure recovery and actual paid expiry were not tested here. No secrets, customer identifiers or verification links are included in this record. The application fix was committed separately but merged with the documentation through #212 on 3 December; the commit on main is `325e6a1`. Vercel deployed the merge. Portal cancellation on the live site has not been repeated since that deployment.

## Webhook query and recorded output

The read-only query run on 1 December against the isolated local database was:

```sql
SELECT type, "processedAt"
FROM "StripeWebhookEvent"
ORDER BY "processedAt" DESC
LIMIT 10;
```

The query returned these five rows. Timestamps below are UTC, as serialized in the recorded query output. This is the 1 December snapshot, not a new query run on 5 December. Event IDs and customer details were not selected.

| type                          | processedAt (UTC)        |
| ----------------------------- | ------------------------ |
| customer.subscription.updated | 2026-12-01T18:44:01.301Z |
| customer.subscription.updated | 2026-12-01T18:44:00.419Z |
| checkout.session.completed    | 2026-12-01T18:43:40.981Z |
| customer.subscription.created | 2026-12-01T18:43:40.844Z |
| invoice.paid                  | 2026-12-01T18:43:40.701Z |

The same read-only check queried the billing state without identity fields:

```sql
SELECT status, "cancelAtPeriodEnd", "paidUntil", "lastSyncedAt"
FROM "BillingAccount"
ORDER BY "lastSyncedAt" DESC NULLS LAST
LIMIT 3;
```

| status | cancelAtPeriodEnd | paidUntil (UTC)          | lastSyncedAt (UTC)       |
| ------ | ----------------- | ------------------------ | ------------------------ |
| active | true              | 2027-01-01T18:43:36.000Z | 2026-12-01T19:02:20.747Z |

The webhook handler verifies the Stripe signature before invoking the service. The service writes the event record in the same successful transaction as reconciliation. These records establish successful application-side webhook processing; they do not reconstruct HTTP response logs, prove every delivery succeeded or verify renewal and expiry.
