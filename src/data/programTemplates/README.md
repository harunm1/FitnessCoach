# src/data/programTemplates

The ready-made training programs a user can start from, one JSON file each:

- `full-body-3-beginner.json`: full body, 3 days a week, for beginners.
- `hypertrophy-split-3.json`: a 3-day muscle-building split.
- `push-pull-legs-6.json`: push, pull and legs, each twice a week.
- `upper-lower-4.json`: two upper-body and two lower-body days a week.

Each file has an `id`, a `version`, a name and a summary, followed by the days and their exercises. The code that loads, checks and turns a template into a plan is in `src/lib/programs/`.
