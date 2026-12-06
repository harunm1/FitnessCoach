# src/app/progress/weight

`actions.ts` holds `logBodyWeight`, the Server Action behind the weight form on the Progress page. It saves one weight per user per day, so entering a second weight for a day replaces the first. `actions.test.ts` tests it. The rules are in `src/lib/progress/`.
