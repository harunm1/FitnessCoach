# prisma/migrations

One folder per migration, each with a `migration.sql`, named with the date and time it was created. Prisma applies them in that order; `migration_lock.toml` records that the database is PostgreSQL. Do not edit a migration that has been applied: add a new one.

In order:

- `20261023210511_init`: the first tables and enums: users, profiles, exercises, plans, plan days, workouts, set logs, conversations, messages and progress photos.
- `20261031210000_add_running_metrics`: running columns on workouts.
- `20261103210000_add_stripe_billing`: billing accounts and the Stripe webhook event table.
- `20261103230000_running_and_profile_fields`: training mode and activity level, day kinds (strength, run, rest), run types and planned runs.
- `20261108090000_add_better_auth`: sessions, accounts, verification and rate-limit tables for sign-in.
- `20261112141041_coach_plan_request_limit`: when a user last asked the coach for a plan.
- `20261112145130_coach_event`: the stored record of each coach call.
- `20261117120000_coach_event_cached_outcome`: a `cached` outcome for coach calls.
- `20261120120000_add_substitution_reason`: why an exercise was substituted.
- `20261121120000_add_set_pain_scores`: optional pain scores on a set and the next morning.
- `20261122180000_workout_import_source`: where an imported workout came from, and a key so a second upload adds nothing.
- `20261124180000_add_query_indexes`: indexes for the plan and workout queries.
- `20261124180100_keep_one_active_plan_and_open_workout`: data clean-up before the next migration.
- `20261124180200_one_active_plan_one_open_workout`: one active plan per user and one open workout per plan.
- `20261124180300_range_checks`: range checks on coaching and logging numbers.
- `20261124190000_add_body_weight`: body weight entries.
- `20261124200000_run_log_upper_bounds`: upper bounds on a logged run.
- `20261125140000_user_unit_preferences`: the unit choices for weight and distance.
- `20261125200000_queued_set_keys`: keys that stop an offline set from being applied twice.
- `20261125210000_data_export`: stored data exports.
- `20261125210000_workout_active_clock`: workout duration counts active time only.
- `20261126010000_photo_kind_exercise_link`: progress and form photos, and the exercise a form photo shows.
- `20261126020000_program_templates`: weekdays on plan days and the template source for plans.
- `20261204210000_plan_deload_schedule`: scheduled deload weeks on plans.
- `20261206150000_workout_readiness`: the readiness choice saved on a workout.
- `20261206170000_exercise_owner`: an optional owner on exercises, for titles an import keeps as one user's own (additive, nullable; D65).

CI builds the test database from these migrations on every run, and the Vercel build runs them against a new database.
