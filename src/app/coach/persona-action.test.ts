// The persona cookie (#80, D57): set by a Server Action for the signed-in user, read back
// with a safe fallback.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUser, revalidatePath, jar, cookies } = vi.hoisted(() => {
  const jar = { get: vi.fn(), set: vi.fn() };
  return {
    requireUser: vi.fn(),
    revalidatePath: vi.fn(),
    jar,
    cookies: vi.fn(async () => jar),
  };
});
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("next/headers", () => ({ cookies }));
import { readPersona } from "./persona-cookie";
import { setPersona } from "./persona-action";

beforeEach(() => {
  vi.clearAllMocks();
  cookies.mockResolvedValue(jar);
  requireUser.mockResolvedValue({ id: "u1" });
});

describe("setPersona", () => {
  it("stores a valid persona in an http-only cookie for a year", async () => {
    expect(await setPersona("SUPPORTIVE")).toEqual({ status: "saved" });
    expect(jar.set).toHaveBeenCalledWith(
      "fc.persona",
      "SUPPORTIVE",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      }),
    );
    expect(revalidatePath).toHaveBeenCalledWith("/coach");
  });

  it("refuses a value that is not a persona and sets nothing", async () => {
    expect(await setPersona("DRILL")).toEqual({
      status: "error",
      message: "Choose one of the coaching styles.",
    });
    expect(jar.set).not.toHaveBeenCalled();
  });

  it("requires a signed-in user", async () => {
    requireUser.mockRejectedValue(new Error("not signed in"));
    await expect(setPersona("DIRECT")).rejects.toThrow("not signed in");
    expect(jar.set).not.toHaveBeenCalled();
  });
});

describe("readPersona", () => {
  it("reads the cookie", async () => {
    jar.get.mockReturnValue({ value: "STRICT" });
    expect(await readPersona()).toBe("STRICT");
  });

  it("falls back to the default for no cookie or a bad one", async () => {
    jar.get.mockReturnValue(undefined);
    expect(await readPersona()).toBe("TECHNICAL");
    jar.get.mockReturnValue({ value: "drill" });
    expect(await readPersona()).toBe("TECHNICAL");
  });

  it("falls back to the default outside a request", async () => {
    cookies.mockRejectedValue(new Error("outside a request scope"));
    expect(await readPersona()).toBe("TECHNICAL");
  });
});
