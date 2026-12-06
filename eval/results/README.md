# eval/results

The recorded output of the coach evals in `eval/`: one file per run, named with the date, then the provider or fixture set, then a label such as `round2` or `rerun1`.

- `.jsonl` files hold one JSON line per profile or chat case, with the replies, verifier results, retries, fallbacks and timings.
- `.json` files from the first runs hold the provider, the model and a list of rows.

The results are evidence for `docs/COACH_EVAL.md`, so they are kept as they were written and not edited. New runs of `eval/coachEval.ts`, `eval/repeatRun.ts` and `eval/chatEval.ts` append here.
