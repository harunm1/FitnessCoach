# src/app/api/coach

`route.ts` is `POST /api/coach`, the streamed coach chat. It checks the user's tier (`COACH_TIERS`) on the server, runs the same safety and reply checks as the chat action, and streams the reply to the browser a checked sentence at a time, then says whether the exchange was saved. The browser side of that protocol is `src/app/coach/stream-client.ts`.

The tests cover access (`route-access.test.ts`), the route itself (`route.test.ts`) and the saved example reply (`route-saved-example.test.ts`). The coach logic is in `src/lib/coach/`; the Architecture document lists the streaming under "Advanced features".
