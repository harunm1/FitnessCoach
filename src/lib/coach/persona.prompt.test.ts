// The persona in the chat system prompt (#80, D57): only a style line is added.
import { describe, expect, it } from "vitest";
import { buildCoachSystemPrompt, type CoachContext } from "./chat";

const ctx: CoachContext = {
  goal: "STRENGTH",
  level: "INTERMEDIATE",
  daysPerWeek: 3,
  equipment: ["barbell"],
  injuries: null,
  sessionLines: ["Bench press 3 x 8"],
};

describe("buildCoachSystemPrompt with a persona", () => {
  it("is unchanged for no persona and for the default", () => {
    const plain = buildCoachSystemPrompt(ctx);
    expect(buildCoachSystemPrompt({ ...ctx, persona: "TECHNICAL" })).toBe(
      plain,
    );
  });

  it("adds the style line after the rules and before the user's data", () => {
    const prompt = buildCoachSystemPrompt({ ...ctx, persona: "SUPPORTIVE" });
    const lines = prompt.split("\n");
    const style = lines.findIndex((line) => line.startsWith("Style, wording"));
    expect(style).toBeGreaterThan(0);
    expect(lines.findIndex((line) => line.startsWith("Goal:"))).toBeGreaterThan(
      style,
    );
    expect(prompt).toContain("Never diagnose and never name a medication");
  });

  it("keeps every other line identical across personas", () => {
    const base = buildCoachSystemPrompt(ctx).split("\n");
    for (const persona of ["SUPPORTIVE", "DIRECT", "STRICT"] as const) {
      const lines = buildCoachSystemPrompt({ ...ctx, persona }).split("\n");
      expect(
        lines.filter((line) => !line.startsWith("Style, wording")),
      ).toEqual(base);
    }
  });
});
