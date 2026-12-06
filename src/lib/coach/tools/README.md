# src/lib/coach/tools

The lookups the coach can make about the signed-in user. The server runs them on every chat turn, and each reads only rows where the user id comes from the session, never from a message.

- `index.ts`: the list of tools, in the order the prompt names them.
- `recentWorkouts.ts`: the user's finished workouts over the last 28 days, imported ones included.
- `bodyWeightTrend.ts`: the user's weigh-ins from Progress over the last 90 days.
- `earlierReports.ts`: pain the user reported in earlier conversations over the last 60 days, by date and area, never their words; nothing from before they cleared it on Your data.
- `trainingProfile.ts`: the training profile and one exercise's history, computed once per turn.
- `period.ts`: dates and periods as the tools write them, such as "24 Nov 2026".
- `types.ts`: what a tool returns: its name, the period it covers and a few short lines.

`bodyWeightTrend.test.ts`, `earlierReports.test.ts`, `recentWorkouts.test.ts` and `trainingProfile.test.ts` are the tests; `tests/integration/coach-tools.test.ts` and `coach-memory.test.ts` check one user's data never reaches another's prompt.
