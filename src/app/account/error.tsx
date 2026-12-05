// Error state for /account (#221, D51): no raw error text, and a retry that re-fetches the segment.
"use client";

import { RouteErrorPanel } from "@/components/errors/RouteErrorPanel";

type AccountErrorProps = {
  // Server errors arrive with a generic message in production, so it is never shown.
  error: unknown;
  // Next.js 16.3+: re-fetches and re-renders the segment; reset() would not re-fetch.
  retry: () => void;
};

export default function AccountError({ retry }: AccountErrorProps) {
  return (
    <RouteErrorPanel
      heading="Your account page did not load"
      message="Your settings are unchanged. Try again in a moment."
      retry={retry}
      testId="account-error"
    />
  );
}
