// Error state for /history (#221, D51): no raw error text, and a retry that re-fetches the segment.
"use client";

import { RouteErrorPanel } from "@/components/errors/RouteErrorPanel";

type HistoryErrorProps = {
  // Server errors arrive with a generic message in production, so it is never shown.
  error: unknown;
  // Next.js 16.3+: re-fetches and re-renders the segment; reset() would not re-fetch.
  retry: () => void;
};

export default function HistoryError({ retry }: HistoryErrorProps) {
  return (
    <RouteErrorPanel
      heading="History did not load"
      message="Your past workouts are saved. Try again in a moment."
      retry={retry}
      testId="history-error"
    />
  );
}
