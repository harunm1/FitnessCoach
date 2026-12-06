# src/lib/body-map

`muscles.ts` backs the body map. It lists the 13 muscle names the map uses (shoulders, chest, biceps, triceps, forearms, abdominals, middle back, lats, lower back, quadriceps, glutes, hamstrings and calves) and finds the exercises that work a muscle, putting those with it as a primary muscle first. `coachMuscleFor` picks the muscle the exercise chat is asked about for an exercise (first primary, then secondary, on the map; D66). `muscles.test.ts` tests it.
