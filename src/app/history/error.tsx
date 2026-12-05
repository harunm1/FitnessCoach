// Error state for /history (#221, D51): no raw error text, and a retry that re-fetches the segment.
"use client";

import { RouteErrorPanel } from "@/components/errors/RouteErrorPanel";
import { errorDigest } from "@/lib/errors/requestErrorLog";

type HistoryErrorProps = {
  // Only its digest is shown; the message is never shown (generic in production anyway).
  error: unknown;
  // Next.js 16.3+: re-fetches and re-renders the segment; reset() would not re-fetch.
  retry: () => void;
};

export default function HistoryError({ error, retry }: HistoryErrorProps) {
  return (
    <RouteErrorPanel
      digest={errorDigest(error)}
      heading="History did not load"
      message="Your past workouts are saved. Try again in a moment."
      retry={retry}
      testId="history-error"
    />
  );
}
