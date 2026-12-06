# src/app/coach

The Coach page at `/coach`: the button "Personalize with the coach" above the saved conversation and the message box. Users on a tier without coach access, or who have not taken the quiz, see a message instead.

- `page.tsx`: the page. `CoachForm.tsx`, `MessageList.tsx`, `UnsavedNotice.tsx` and `PersonalizeButton.tsx` are its parts: the form that streams checked sentences, the saved conversation (a live log so a screen reader reads each new reply), the notice for a reply that was not saved with a button to send it again, and the personalize button.
- `actions.ts`: `sendCoachMessage`, the Server Action for one exchange: access check, safety rules, the model, then both messages saved. `request.ts` is the admission check shared with the streaming route.
- `personalize-action.ts`: `personalizeWithCoach`, which asks the coach for a plan on demand.
- `stream-client.ts`: the browser side of the streaming protocol: checked reply pieces, then an explicit save result.
- `copy.ts` and `limits.ts`: the fixed wording on the screen and the message limits. They are separate files because a `"use server"` file may only export async functions.
- `error.tsx`: the error screen for this route.

The `.test.ts` and `.test.tsx` files test each part. The coach logic is in `src/lib/coach/`.
