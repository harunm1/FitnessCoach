// Shared body of the route-level error states (#221, D51): a heading, a short alert and a Try again button that calls retry().
// No hooks, so the error files that use it can be rendered and walked as plain functions in tests.

type RouteErrorPanelProps = {
  testId: string;
  heading: string;
  message: string;
  retry: () => void;
};

export function RouteErrorPanel({
  testId,
  heading,
  message,
  retry,
}: RouteErrorPanelProps) {
  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground sm:px-8 sm:py-12">
      <section className="mx-auto max-w-2xl py-10" data-testid={testId}>
        <h1 className="text-3xl font-semibold">{heading}</h1>
        <p className="mt-3 text-sm leading-6 text-foreground/70" role="alert">
          {message}
        </p>
        <button
          className="mt-6 min-h-12 bg-foreground px-5 text-sm font-semibold text-background transition-opacity hover:opacity-80"
          onClick={() => retry()}
          type="button"
        >
          Try again
        </button>
      </section>
    </main>
  );
}
