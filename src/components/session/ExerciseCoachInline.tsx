// "Ask the coach" under an exercise on the workout page (D66): opens the existing exercise
// coach chat inline, so a question about this lift does not leave the workout.
"use client";

import { useId, useState } from "react";
import ExerciseCoachChat from "@/components/ExerciseCoachChat";
import { Button } from "@/components/ui/button";

type ExerciseCoachInlineProps = {
  exerciseId: string;
  exerciseName: string;
  muscle: string;
};

export default function ExerciseCoachInline({
  exerciseId,
  exerciseName,
  muscle,
}: ExerciseCoachInlineProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <div>
      <Button
        aria-controls={panelId}
        aria-expanded={open}
        aria-label={`Ask the coach about ${exerciseName}`}
        className="min-h-11 px-4"
        onClick={() => setOpen((current) => !current)}
        type="button"
        variant="outline"
      >
        Ask the coach
      </Button>
      <div id={panelId}>
        {open && <ExerciseCoachChat exerciseId={exerciseId} muscle={muscle} />}
      </div>
    </div>
  );
}
