# src/app/account

The Settings page at `/account`: profile photo, display units, rest alerts, password, billing, and the link to the data exports.

- `page.tsx`: the page. It shows a snapshot for the request, and permission checks stay in the server guard.
- `actions.ts`: starts the free trial.
- `unit-actions.ts`: saves the weight and distance units.
- `profile-photo-actions.ts`: uploads, edits and removes the profile photo.
- `billing-actions.ts`: starts a Stripe checkout, opens the billing portal and refreshes the billing state.
- `error.tsx`: the error screen for this route.
- `data/`: the page that lists and creates data exports, and shows and clears what the coach remembers (`memoryActions.ts`).

The `.test.ts` files test the actions. The logic is in `src/lib/auth/`, `src/lib/billing/` and `src/lib/units/`.
