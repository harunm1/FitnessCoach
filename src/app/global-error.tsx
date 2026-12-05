// Last-resort error state (#221, D51): replaces the root layout when it fails, so it brings its own html, body and styles.
"use client";

import "./globals.css";

type GlobalErrorProps = {
  // Never shown: production server errors carry only a generic message and a digest.
  error: unknown;
  // Next.js 16.3+: re-fetches and re-renders the root.
  retry: () => void;
};

export default function GlobalError({ retry }: GlobalErrorProps) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#f5f6f2] font-sans text-[#19211d] antialiased">
        <title>Something went wrong | FitnessCoach</title>
        <main className="px-5 py-8 sm:px-8 sm:py-12">
          <section
            className="mx-auto max-w-2xl py-10"
            data-testid="global-error"
          >
            <h1 className="text-3xl font-semibold">
              FitnessCoach did not load
            </h1>
            <p
              className="mt-3 text-sm leading-6 text-[#19211d]/75"
              role="alert"
            >
              Your plan and logged workouts are saved. Try again in a moment.
            </p>
            <button
              className="mt-6 min-h-12 bg-[#19211d] px-5 text-sm font-semibold text-[#f5f6f2] transition-opacity hover:opacity-80"
              onClick={() => retry()}
              type="button"
            >
              Try again
            </button>
          </section>
        </main>
      </body>
    </html>
  );
}
