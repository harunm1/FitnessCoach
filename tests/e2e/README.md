# tests/e2e

Playwright browser tests in Chromium. Run them with `npm run test:e2e`. `playwright.config.ts` starts the production build of the app on port 13100 with the test database, plus a test mail server and a stand-in for the model provider, and runs one worker at a time.

The specs cover what a user does in the browser:

- Sign-in and accounts: `auth`, `access`, `account-ui`, `change-password`, `google-signin`, `signed-out-redirect` and `coach-signed-out`.
- Training: `quiz-session`, `session-cards`, `session-focus`, `session-timer`, `offline-sync`, `programs`, `personalize` and `personalize-hybrid`, with `plate-helper` (plates and warm-up for a barbell lift) and `readiness` (the check before a strength session) and `video-link` (the how-to video link on each exercise).
- Coach: `coach-persona` (the coaching style picker saves a device cookie), `body-map-follow-up` (four tap-only questions, a pain answer gets the fixed stop reply with no model call) and `coach-memory` (an earlier pain report is listed on Your data and cleared there).
- Progress and records: `progress-calendar`, `history-import-rows`, `past-workout` (log a past workout) and `photos`, with `camera` using Chromium's fake camera.
- Layout: `nav-layout` checks the sidebar and menu at phone, tablet and desktop widths in light and dark, with no sideways scrolling.

`helpers/` holds the shared setup for the specs.
