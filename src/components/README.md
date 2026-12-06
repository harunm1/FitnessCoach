# src/components

The React components, grouped by feature in the sub-folders. The files here are shared across pages. Components that use the browser start with `"use client"`; the rest are server components. A `.test.tsx` file sits next to most of them.

- `BodyMap.tsx`: the interactive body map. Choosing a muscle lists matching exercises and opens a coach panel for that spot.
- `QuizForm.tsx`: the onboarding quiz that builds the first plan.
- `RestTimer.tsx`, `WorkoutElapsedTime.tsx`, `LocalTime.tsx`: the rest countdown, the workout clock and a time shown in the user's own time zone.
- `RunMetricsForm.tsx` and `WeightUnitSwitch.tsx`: the form for a run's distance and time, and the kg or lb switch.
- `ExerciseCoachChat.tsx` and `ExerciseCueDetails.tsx`: the chat about one exercise, and its cues and common mistakes.
- `ExerciseVideoLink.tsx`: the "How-to videos" link for one exercise, a YouTube search built in code (D55).
- `ExerciseFollowUp.tsx`: the body-map follow-up, four questions answered by buttons before the coach answers (D58).
- `WhyThisPlan.tsx`: the "Why this plan" panel, which says which source made the plan and which rules it meets.

Sub-folders: `account/`, `auth/`, `coach/`, `errors/`, `history/`, `import/`, `nav/`, `photos/`, `programs/`, `progress/`, `session/`, `theme/` and `ui/`. The logic behind them is in `src/lib/`.
