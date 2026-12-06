# src/app/api

The API routes. They all run on the Node.js runtime.

- `coach/`: the streamed coach chat, `POST /api/coach`.
- `auth/[...all]/`: the Better Auth handler for sign-in, sign-up, email verification and password reset.
- `exports/[id]/download/`: downloads one of the signed-in user's data exports.
- `photos/[id]/download/`: downloads one of the signed-in user's photos.
- `stripe/webhook/`: receives Stripe's billing events.

Every route that returns a user's data checks the session first. Their logic is in `src/lib/`.
