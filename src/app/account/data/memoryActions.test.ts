// #84, D61: clearing what the coach remembers sets the clear time on the signed-in user only.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUser, revalidatePath, userUpdate } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  revalidatePath: vi.fn(),
  userUpdate: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ requireUser }));
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@/lib/prisma", () => ({ prisma: { user: { update: userUpdate } } }));

import { clearCoachMemory } from "./memoryActions";

beforeEach(() => {
  vi.clearAllMocks();
  requireUser.mockResolvedValue({ id: "session-owner" });
  userUpdate.mockResolvedValue({});
});

describe("clearCoachMemory", () => {
  it("sets the clear time on the session user and refreshes the page", async () => {
    const before = Date.now();
    await clearCoachMemory();
    const args = userUpdate.mock.calls[0][0];
    expect(args.where).toEqual({ id: "session-owner" });
    expect(args.data.coachMemoryClearedAt.getTime()).toBeGreaterThanOrEqual(
      before,
    );
    expect(revalidatePath).toHaveBeenCalledWith("/account/data");
  });

  it("changes nothing for a signed-out user", async () => {
    requireUser.mockRejectedValue(new Error("NEXT_REDIRECT"));
    await expect(clearCoachMemory()).rejects.toThrow("NEXT_REDIRECT");
    expect(userUpdate).not.toHaveBeenCalled();
  });
});
