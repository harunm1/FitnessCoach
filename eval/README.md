# eval

The scripts that measure the AI coach. They call the real model providers, so they need API keys in the local environment file and are never run in CI. The results and the reasoning are written up in `docs/COACH_EVAL.md`; the Architecture document covers them under "The coach" and "Testing".

Plan evals:

- `coachEval.ts`: runs the fixed test profiles against the coach and appends one JSON line per run to `results/`: every reply, verifier result, retry, fallback and timing. `args.ts` reads its command line and `evalProfile.ts` runs one profile.
- `repeatRun.ts`: runs each profile many times on one provider, paced under the free-tier limits, and can resume after a daily cap. `pacing.ts` turns the limits into a wait and a daily budget, and `repeatRow.ts` decides which rows count.
- `consistencyReport.ts`: prints the per-profile consistency table for one repeat results file.
- `fixtures-library.json`: the exercise library the profiles pick from.

Chat evals:

- `chatCases.ts`: fixed chat messages, each with the topics it raises.
- `chatChecks.ts`: checks one reply for length and for notices the user did not ask for.
- `chatEval.ts`: sends each case through the production chat path once and appends the results.

The `.test.ts` files test the argument parsing, pacing, row selection and reply checks with Vitest.
