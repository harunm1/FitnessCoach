import { describe, expect, it } from "vitest";
import { TRUNCATION_NOTE } from "./providers";
import { endsMidSentence, withCutNote } from "./replyEnd";

describe("endsMidSentence", () => {
  it.each([
    "Nutrition questions are outside my",
    "Rest 90",
    "Keep your back flat,",
    "Two things matter;",
    "Try this:",
    "Nutrition questions are outside my  ",
  ])("reads %j as cut", (text) => {
    expect(endsMidSentence(text)).toBe(true);
  });

  it.each([
    "Keep it up.",
    "Ready for more?",
    "Nice work!",
    "Do the set (3 x 10).",
    'He said "stop."',
    "Great session 💪",
    `Nutrition questions are outside my${TRUNCATION_NOTE}`,
    "",
  ])("reads %j as finished", (text) => {
    expect(endsMidSentence(text)).toBe(false);
  });
});

describe("withCutNote", () => {
  it("adds the cut-short note to the exact reported text", () => {
    expect(withCutNote("Nutrition questions are outside my")).toBe(
      `Nutrition questions are outside my${TRUNCATION_NOTE}`,
    );
  });

  it("leaves a finished reply, and one that already has the note, alone", () => {
    expect(withCutNote("Keep it up.")).toBe("Keep it up.");
    const already = `Keep your back${TRUNCATION_NOTE}`;
    expect(withCutNote(already)).toBe(already);
  });
});
