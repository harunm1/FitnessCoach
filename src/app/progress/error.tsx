// Error state for /progress (#221, D51): no raw error text, and a retry that re-fetches the segment.
"use client";

import { RouteErrorPanel } from "@/components/errors/RouteErrorPanel";

type ProgressErrorProps = {
  // Server errors arrive with a generic message in production, so it is never shown.
  error: unknown;
  // Next.js 16.3+: re-fetches and re-renders the segment; reset() would not re-fetch.
  retry: () => void;
};

export default function ProgressError({ retry }: ProgressErrorProps) {
  return (
    <RouteErrorPanel
      heading="Progress did not load"
      message="Your logged workouts are saved. Try again in a moment."
      retry={retry}
      testId="progress-error"
    />
  );
}
