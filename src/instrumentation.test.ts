// Checks that onRequestError writes one structured line through console.error (#221).
import { afterEach, describe, expect, it, vi } from "vitest";
import { onRequestError } from "./instrumentation";

afterEach(() => vi.restoreAllMocks());

describe("onRequestError", () => {
  it("logs the route and digest, not the message", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    await onRequestError(
      Object.assign(new Error("private detail"), { digest: "42" }),
      { path: "/account", method: "POST", headers: {} },
      {
        routerKind: "App Router",
        routePath: "/account",
        routeType: "action",
        revalidateReason: undefined,
      },
    );
    expect(spy).toHaveBeenCalledTimes(1);
    const text = JSON.stringify(spy.mock.calls[0]);
    expect(text).toContain('\\"digest\\":\\"42\\"');
    expect(text).toContain('\\"route\\":\\"/account\\"');
    expect(text).not.toContain("private detail");
  });
});
