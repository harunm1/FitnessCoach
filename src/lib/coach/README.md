# src/lib/coach

The AI coach. The Architecture document describes it under "The coach"; the design rule is that safety and correctness live in plain TypeScript, not in the prompt, so no message can talk the model out of them. `docs/COACH_EVAL.md` has the evaluation. Each module with logic has a `.test.ts` beside it, and model calls are replaced by saved replies in the tests.

Plans:

- `generatePlan.ts`: asks the model for a plan, verifies it, retries once with the problems listed, then falls back. `schema.ts` is the JSON shape the model must return.
- `verify.ts` and `verifyRunning.ts`: the verifier, with no second model. It checks every exercise exists, fits the equipment and avoids reported injuries, and that the day count matches. It reports every problem, not just the first.
- `defaultPlan.ts`, `runningPlan.ts`, `hybridWeek.ts` and `warmup.ts`: the rule-based plans used when the coach fails or has not been asked, for strength, running, and a mix of both, with the warm-up slot.
- `personalize.ts` and `personalizeInputs.ts`: "Personalize with the coach", which saves the coach's plan only if the verifier passed it.
- `saveWeek.ts`: saves a week as the user's one active plan, in a transaction. `deload.ts` proposes a lighter week when two fatigue signals agree. `whyThisPlan.ts` builds the "Why this plan" rows.

Chat and safety:

- `chat.ts` and `chatStream.ts`: one coach chat turn, with a fixed order of checks, and the streamed version that sends the reply a sentence at a time. `exerciseChat.ts` is the chat about one exercise; `bodyMapFollowUp.ts` is its four tap-only follow-up questions after a set and `exerciseTurn.ts` turns a typed question or those answers into the saved turn (D58); and `conversation.ts` loads and saves the conversation by user id.
- `safetyScreen.ts`, `safetyModel.ts`, `guardrails.ts` and `distress.ts`: the layered safety screen: a model check that can only raise the response, a word list as the deterministic floor, and the check-in for distress. Crisis and red-flag messages get a fixed reply with no chat call.
- `painTrafficLight.ts`, `jointSubstitutions.ts` and `exerciseJointMappings.ts`: the pain rule (repeat, hold or stop) and joint-aware exercise swaps. `planSafetyNote.ts` is the note shown when the profile lists an injury.
- `attemptLimit.ts`: the per-user limit on coach messages.

Providers, logging and demo:

- `providers.ts` and `providerHealth.ts`: the two model providers (Groq, with Gemini as fallback), retries and fallback, and a small health memory that skips a provider that keeps failing.
- `coachLog.ts` and `coachSink.ts`: one record per model call, written to the database.
- `consistency.ts` and `evalProfiles.ts`: the measures and the ten fixed profiles used by the evals in `eval/`.
- `demoPlans.ts`, `demoReplies.ts` and their JSON files: stored plans and replies served in demo mode when both providers fail.

Sub-folders: `tools/` (what the coach can look up about the user) and `fixtures/` (test profiles).
