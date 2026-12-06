# src/app/onboarding

The quiz at `/onboarding`, which asks for goal, days a week, equipment, injuries and training mode, and builds the user's first plan.

- `page.tsx`: the page, with `QuizForm`.
- `actions.ts`: `saveQuizProfile`, the Server Action that saves the answers and the plan. A quiz that includes running makes a week with run days.

`page.test.tsx` is the test. The logic is in `src/lib/onboarding/`, `src/lib/programs/` and `src/lib/coach/`.
