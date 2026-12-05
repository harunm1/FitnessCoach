// Builds the one log line written for a server error (#221, D51): the route template, kind, method and digest.
// The message, the real path (it can hold ids or query values) and the headers are left out, so no personal data is logged.

type RequestInfo = { path: string; method: string };
type RouteContext = { routePath: string; routeType: string };

export type RequestErrorLog = {
  event: "request_error";
  route: string;
  routeType: string;
  method: string;
  digest: string | null;
};

// The digest Next.js puts on a server error, or null; shared by the log line and the error screens.
export function errorDigest(error: unknown): string | null {
  if (typeof error !== "object" || error === null) return null;
  const digest = (error as { digest?: unknown }).digest;
  return typeof digest === "string" ? digest : null;
}

export function requestErrorLog(
  error: unknown,
  request: RequestInfo,
  context: RouteContext,
): RequestErrorLog {
  return {
    event: "request_error",
    route: context.routePath,
    routeType: context.routeType,
    method: request.method,
    digest: errorDigest(error),
  };
}
