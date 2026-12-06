# src/lib/programs

Ready-made training programs and how the coach adapts them to one user. A program is a template plus a list of changes the user can accept or revert. The templates are in `src/data/programTemplates/`.

- `templateSchema.ts` and `templates.ts`: the shape of a template, and loading and checking them. A template that fails the schema fails the tests.
- `closest.ts`: the template closest to a quiz profile, by days per week, then level, then goal.
- `fit.ts`: fits a template to the user's equipment and reported trouble spots by rule, before and without the coach.
- `quizProgram.ts`: the quiz's first plan: the closest template, fitted by rule, with no model call.
- `adapt.ts`, `model.ts` and `parseChanges.ts`: the coach adapts a template. Rules fit it first, the model proposes changes, and the reply is parsed into changes.
- `guardrails.ts`: deterministic checks, with no model, on the template as shipped, on the template with the coach's changes applied, and on the user's accepted mix of changes before it is saved.
- `changes.ts`: the change list: its schema and applying it to a template.
- `deload.ts`: each template's deload variant, derived from it and not stored.
- `context.ts`: what the program actions need to know about one user.
- `save.ts`: turns a program into one saved plan.
- `folders.ts` and `weekdays.ts`: the Programs page's folders of day routines and the weekday names.

Each module with logic has a `.test.ts` beside it.
