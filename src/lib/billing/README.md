# src/lib/billing

Stripe billing in test mode. It is off the main demo path; `docs/BILLING.md` describes it.

- `config.ts`: reads the Stripe settings from the environment.
- `plans.ts`: loads the plans and their prices, and picks the price for a checkout. `types.ts` holds the plan and price types.
- `stripe.ts`: the gateway to Stripe: checks URLs and prices, builds price labels, and creates checkout and portal sessions.
- `service.ts`: `BillingService` applies subscription events to the user's billing account and tier.
- `webhook.ts`: the handler behind `/api/stripe/webhook`. It checks the Stripe signature and passes events on to the service.
- `checkout-return.ts`: after the user comes back from Stripe's page, waits and retries until the webhook has updated the account.
- `runtime.ts`: builds the billing service for a request and gives the billing overview shown on the account page.

Each module has a `.test.ts` beside it.
