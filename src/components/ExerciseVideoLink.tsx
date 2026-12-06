import { exerciseVideoSearchUrl } from "@/lib/exercises/videoLink";

type ExerciseVideoLinkProps = {
  exerciseName: string;
};

// A YouTube search for the exercise's form (#173, D55), shown on the workout page and in
// Explore by muscle. The address is built in code, never written by a model.
export default function ExerciseVideoLink({
  exerciseName,
}: ExerciseVideoLinkProps) {
  return (
    <a
      aria-label={`How-to videos for ${exerciseName}: YouTube search, opens in a new tab`}
      className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
      href={exerciseVideoSearchUrl(exerciseName)}
      rel="noopener noreferrer"
      target="_blank"
    >
      How-to videos
    </a>
  );
}
