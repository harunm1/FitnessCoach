# src/app/api/stripe/webhook

`route.ts` is `POST /api/stripe/webhook`, where Stripe sends billing events. It hands the request to the handler in `src/lib/billing/webhook.ts`, which checks the Stripe signature before anything is applied to a user's account.
