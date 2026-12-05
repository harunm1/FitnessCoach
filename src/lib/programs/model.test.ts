// Which model adapts a program (D38): the coach's providers, or a fixed reply for the
// browser test. The fixed reply is never used on Vercel.
import { afterEach, describe, expect, it, vi } from "vitest";
import { sharedProviderHealth } from "@/lib/coach/providerHealth";
import { programModel } from "./model";

const reply = { changes: [] };

describe("programModel", () => {
  it("answers with the test reply when PROGRAM_MODEL_STUB is set off Vercel", async () => {
    const model = programModel({ PROGRAM_MODEL_STUB: JSON.stringify(reply) });
    await expect(model("prompt")).resolves.toEqual(reply);
  });

  it("ignores the test reply on Vercel", async () => {
    const model = programModel({
      PROGRAM_MODEL_STUB: JSON.stringify(reply),
      VERCEL: "1",
    });
    // No provider key in this env, so the real chain cannot be built: the call fails
    // and the adapter falls back to the template.
    await expect(model("prompt")).rejects.toThrow(/GROQ_API_KEY/);
  });

  it("fails the call, rather than the page, when no provider key is set", async () => {
    await expect(programModel({})("prompt")).rejects.toThrow(/GROQ_API_KEY/);
  });
});

// #222, D52: a program adapt call has its own 10 s limit and no retries, so a Groq
// failure there must not cool Groq down for the plan and chat calls that share the
// coach's provider memory.
describe("programModel and the shared provider memory", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });
  it("does not mark Groq as cooling for other calls when an adapt call fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("{}", { status: 503 })),
    );
    sharedProviderHealth.reset();
    const model = programModel({ GROQ_API_KEY: "k", GEMINI_API_KEY: "k" });
    await expect(model("prompt")).rejects.toThrow();
    expect(sharedProviderHealth.cooling("Groq")).toBe(false);
  });
});
