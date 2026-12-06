// App-styled 404 (#221, D51): shown for unknown URLs and every notFound() call (a missing or another user's workout).
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground sm:px-8 sm:py-12">
      <section className="mx-auto max-w-2xl py-10" data-testid="not-found">
        <h1 className="text-3xl font-semibold">This page does not exist</h1>
        <p className="mt-3 text-sm leading-6 text-foreground/70">
          The link may be old, or the workout was removed.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-12 items-center bg-foreground px-5 text-sm font-semibold text-background transition-opacity hover:opacity-80"
            href="/session"
          >
            Go to your next workout
          </Link>
          <Link
            className="inline-flex min-h-12 items-center border border-foreground/30 px-5 text-sm font-semibold"
            href="/"
          >
            Home
          </Link>
        </div>
      </section>
    </main>
  );
}
