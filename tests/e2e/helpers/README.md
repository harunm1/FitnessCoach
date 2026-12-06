# tests/e2e/helpers

Shared setup for the browser specs in the folder above.

- `signed-in.ts`: creates a fresh test user and signs it in through the sign-in form.
- `session-athlete.ts`: creates a signed-in athlete with one exercise and an open workout, logs sets, and removes the rows afterwards, for the session screen specs.
- `projector-readability.ts`: finds visible text that is too small to read on a projector.
