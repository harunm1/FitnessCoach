// Which exercise rows a read may return (D65, #281): the shared library only, or the shared
// library plus the signed-in user's own rows. The database check is
// tests/integration/own-exercises.test.ts; these pin the filters every read site uses.
import { describe, expect, it } from "vitest";
import { SHARED_EXERCISES, sharedOrOwn } from "./visibility";

describe("exercise visibility filters", () => {
  it("shared-only keeps the rows no user owns", () => {
    expect(SHARED_EXERCISES).toEqual({ ownerId: null });
  });

  it("shared-or-own adds exactly the given user's rows", () => {
    expect(sharedOrOwn("user-a")).toEqual({
      OR: [{ ownerId: null }, { ownerId: "user-a" }],
    });
  });

  it("never widens to another user's rows", () => {
    expect(JSON.stringify(sharedOrOwn("user-b"))).not.toContain("user-a");
  });

  it("refuses an empty user id rather than matching rows with no owner twice", () => {
    expect(() => sharedOrOwn("")).toThrow("user id");
  });
});
