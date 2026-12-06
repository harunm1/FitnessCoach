# src/lib/onboarding

The logic behind the quiz that builds a user's first plan.

- `schema.ts`: the quiz options, such as the equipment choices.
- `answers.ts`: helpers for the quiz form: showing saved answers again, bodyweight as an exclusive choice, and the sentence that says how the days are split.
- `hybridQuiz.ts`: a running or both-mode quiz becomes a hybrid week of strength and run days, checked and then saved.

`answers.test.ts`, `hybridQuiz.test.ts` and `schema.test.ts` are the tests.
