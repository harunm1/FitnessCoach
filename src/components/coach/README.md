# src/components/coach

Small pieces of the coach chat.

- `CoachMarkdown.tsx`: shows the coach's Markdown reply as React elements and never as raw HTML.
- `QuickReplies.tsx`: buttons that submit a ready-made question. Each one submits its text with the form around it, so the body-map panel can reuse them.

`CoachMarkdown.test.tsx` and `QuickReplies.test.tsx` are the tests. The coach logic is in `src/lib/coach/`.
