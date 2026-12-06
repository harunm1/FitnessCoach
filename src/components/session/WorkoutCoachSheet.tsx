// The top "Ask the coach" on the workout page (D66): a sheet on the same page, not a trip to
// /coach. It lists today's exercises and shows the existing exercise chat for the chosen one.
"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useAccountTheme } from "@/components/auth/account-theme";
import accountStyles from "@/components/auth/account.module.css";
import ExerciseCoachChat from "@/components/ExerciseCoachChat";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export type CoachSheetExercise = { id: string; name: string; muscle: string };

const WIDE_SCREEN = "(min-width: 640px)";

function subscribeToWidth(onChange: () => void) {
  if (typeof matchMedia !== "function") return () => {};
  const media = matchMedia(WIDE_SCREEN);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

// A phone gets a bottom sheet; from 640 px the sheet is a panel on the right.
function useIsWideScreen() {
  return useSyncExternalStore(
    subscribeToWidth,
    () => typeof matchMedia === "function" && matchMedia(WIDE_SCREEN).matches,
    () => false,
  );
}

export default function WorkoutCoachSheet({
  exercises,
}: {
  exercises: CoachSheetExercise[];
}) {
  const theme = useAccountTheme();
  const wide = useIsWideScreen();
  const [chosenId, setChosenId] = useState(exercises[0]?.id);
  // Chats already opened stay mounted (hidden) so switching exercise keeps their answers.
  const [visited, setVisited] = useState<string[]>(
    exercises[0] ? [exercises[0].id] : [],
  );
  const chosen = exercises.find((item) => item.id === chosenId) ?? exercises[0];
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button className="min-h-11 px-4" type="button" variant="outline" />
        }
      >
        Ask the coach
      </SheetTrigger>
      {/* The sheet renders in a portal outside the page's theme wrapper, so it carries the
          theme itself, as the phone menu does. */}
      <SheetContent
        className={`${accountStyles.themeRoot} gap-3 overflow-y-auto p-4`}
        data-theme={theme}
        side={wide ? "right" : "bottom"}
        style={{
          background: "var(--subtle)",
          color: "var(--text)",
          maxHeight: wide ? undefined : "85dvh",
        }}
      >
        <SheetTitle>Ask the coach</SheetTitle>
        <SheetDescription>
          Pick an exercise from today&apos;s workout and ask about it. Your
          workout stays open.
        </SheetDescription>
        <div
          aria-label="Exercise"
          className="flex flex-wrap gap-2"
          role="group"
        >
          {exercises.map((item) => (
            <Button
              aria-pressed={item.id === chosen?.id}
              className="min-h-11 px-3"
              key={item.id}
              onClick={() => {
                setChosenId(item.id);
                setVisited((current) => [...current, item.id]);
              }}
              type="button"
              variant={item.id === chosen?.id ? "default" : "outline"}
            >
              {item.name}
            </Button>
          ))}
        </div>
        {exercises
          .filter((item) => item.id === chosen?.id || visited.includes(item.id))
          .map((item) => (
            <div hidden={item.id !== chosen?.id} key={item.id}>
              <ExerciseCoachChat exerciseId={item.id} muscle={item.muscle} />
            </div>
          ))}
        <Link
          className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
          href="/coach"
        >
          Open the full coach
        </Link>
      </SheetContent>
    </Sheet>
  );
}
