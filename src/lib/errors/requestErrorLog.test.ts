// Checks the server error log line (#221): route template, kind, method and digest only; never the message, real path or headers.
import { describe, expect, it } from "vitest";
import { requestErrorLog } from "./requestErrorLog";

const request = {
  path: "/history/abc123?email=a@b.c",
  method: "GET",
  headers: { "x-user": "private-header-value" },
};
const context = {
  routerKind: "App Router" as const,
  routePath: "/history/[workoutId]",
  routeType: "render" as const,
};

describe("requestErrorLog", () => {
  it("keeps the route template, kind, method and digest", () => {
    const err = Object.assign(new Error("boom for a@b.c"), {
      digest: "1234567",
    });
    expect(requestErrorLog(err, request, context)).toEqual({
      event: "request_error",
      route: "/history/[workoutId]",
      routeType: "render",
      method: "GET",
      digest: "1234567",
    });
  });

  it("drops the message, the real path and the headers", () => {
    const err = Object.assign(new Error("boom for a@b.c"), { digest: "9" });
    const line = JSON.stringify(requestErrorLog(err, request, context));
    expect(line).not.toContain("a@b.c");
    expect(line).not.toContain("abc123");
    expect(line).not.toContain("private-header-value");
  });

  it("logs a null digest when the thrown value has none", () => {
    expect(requestErrorLog("plain string", request, context).digest).toBe(null);
    expect(requestErrorLog(null, request, context).digest).toBe(null);
  });
});
