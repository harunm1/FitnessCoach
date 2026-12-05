// Error state for /session (#221, D51): no raw error text, and a retry that re-fetches the segment.
"use client";

import { RouteErrorPanel } from "@/components/errors/RouteErrorPanel";

type SessionErrorProps = {
  // Server errors arrive with a generic message in production, so it is never shown.
  error: unknown;
  // Next.js 16.3+: re-fetches and re-renders the segment; reset() would not re-fetch.
  retry: () => void;
};

export default function SessionError({ retry }: SessionErrorProps) {
  return (
    <RouteErrorPanel
      heading="The workout screen did not load"
      message="Sets you already logged are saved. Try again in a moment."
      retry={retry}
      testId="session-error"
    />
  );
}
