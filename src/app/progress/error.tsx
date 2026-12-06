// Error state for /progress (#221, D51): no raw error text, and a retry that re-fetches the segment.
"use client";

import { RouteErrorPanel } from "@/components/errors/RouteErrorPanel";
import { errorDigest } from "@/lib/errors/requestErrorLog";

type ProgressErrorProps = {
  // Only its digest is shown; the message is never shown (generic in production anyway).
  error: unknown;
  // Next.js 16.3+: re-fetches and re-renders the segment; reset() would not re-fetch.
  retry: () => void;
};

export default function ProgressError({ error, retry }: ProgressErrorProps) {
  return (
    <RouteErrorPanel
      digest={errorDigest(error)}
      heading="Progress did not load"
      message="Your logged workouts are saved. Try again in a moment."
      retry={retry}
      testId="progress-error"
    />
  );
}
