// Checks the route-level error states (#221): each renders its own heading, hides the raw error, and Try again calls retry().
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import AccountError from "./account/error";
import GlobalError from "./global-error";
import HistoryError from "./history/error";
import NotFound from "./not-found";
import ProgressError from "./progress/error";
import SessionError from "./session/error";

type ErrorComponent = (props: {
  error: unknown;
  retry: () => void;
}) => ReactElement;
type ButtonProps = { onClick?: () => void; children?: ReactNode };

// Walks the element tree by props (rendering function components on the way), so the components must stay free of hooks.
function findTryAgain(node: ReactNode): ReactElement<ButtonProps> | null {
  if (!isValidElement<ButtonProps>(node)) return null;
  if (typeof node.type === "function") {
    const render = node.type as (props: unknown) => ReactNode;
    return findTryAgain(render(node.props));
  }
  const children = ([] as ReactNode[]).concat(node.props.children ?? []);
  if (node.props.onClick && children.includes("Try again")) return node;
  return children.reduce<ReactElement<ButtonProps> | null>(
    (found, child) => found ?? findTryAgain(child),
    null,
  );
}

const RAW = "relation WorkoutLog does not exist for user 42";

const routes: [string, ErrorComponent, string, string][] = [
  ["/progress", ProgressError, "progress-error", "Progress did not load"],
  [
    "/session",
    SessionError,
    "session-error",
    "The workout screen did not load",
  ],
  ["/history", HistoryError, "history-error", "History did not load"],
  ["/account", AccountError, "account-error", "Your account page did not load"],
];

describe.each(routes)("%s error.tsx", (_route, Component, testId, heading) => {
  it("shows its own heading and test id as an alert, never the raw error", () => {
    const html = renderToStaticMarkup(
      <Component error={new Error(RAW)} retry={() => {}} />,
    );
    expect(html).toContain(`data-testid="${testId}"`);
    expect(html).toContain(heading);
    expect(html).toContain('role="alert"');
    expect(html).not.toContain(RAW);
  });

  it("shows the server error id so a report can be matched to the log", () => {
    const html = renderToStaticMarkup(
      <Component
        error={Object.assign(new Error(RAW), { digest: "3141592" })}
        retry={() => {}}
      />,
    );
    expect(html).toContain("Error id: 3141592");
  });

  it("shows no error id when the error has none", () => {
    const html = renderToStaticMarkup(
      <Component error={new Error(RAW)} retry={() => {}} />,
    );
    expect(html).not.toContain("Error id");
  });

  it("calls retry once when Try again is pressed", () => {
    const retry = vi.fn();
    const button = findTryAgain(Component({ error: new Error("x"), retry }));
    expect(button).not.toBeNull();
    button?.props.onClick?.();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe("global-error.tsx", () => {
  it("renders its own html and body, with no raw error", () => {
    const html = renderToStaticMarkup(
      <GlobalError error={new Error(RAW)} retry={() => {}} />,
    );
    expect(html.startsWith("<html")).toBe(true);
    expect(html).toContain('lang="en"');
    expect(html).toContain("<body");
    expect(html).toContain('data-testid="global-error"');
    expect(html).not.toContain(RAW);
  });

  it("shows the server error id", () => {
    const html = renderToStaticMarkup(
      <GlobalError
        error={Object.assign(new Error(RAW), { digest: "2718" })}
        retry={() => {}}
      />,
    );
    expect(html).toContain("Error id: 2718");
  });

  it("calls retry once when Try again is pressed", () => {
    const retry = vi.fn();
    const button = findTryAgain(GlobalError({ error: new Error("x"), retry }));
    expect(button).not.toBeNull();
    button?.props.onClick?.();
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe("not-found.tsx", () => {
  it("says the page does not exist and links back into the app", () => {
    const html = renderToStaticMarkup(<NotFound />);
    expect(html).toContain('data-testid="not-found"');
    expect(html).toContain("This page does not exist");
    expect(html).toContain('href="/session"');
    expect(html).toContain('href="/"');
  });
});
