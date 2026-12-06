// Tests for the coach persona (#80, D57): a wording style chosen by the user. Only the style
// sentence changes; the default adds nothing to the prompt.
import { describe, expect, it } from "vitest";
import {
  DEFAULT_PERSONA,
  PERSONAS,
  PERSONA_COOKIE,
  PERSONA_LABELS,
  parsePersona,
  personaPromptLines,
} from "./persona";

describe("parsePersona", () => {
  it("accepts each persona id", () => {
    for (const persona of PERSONAS) expect(parsePersona(persona)).toBe(persona);
  });

  it("falls back to the default for anything else", () => {
    expect(parsePersona(undefined)).toBe(DEFAULT_PERSONA);
    expect(parsePersona("")).toBe(DEFAULT_PERSONA);
    expect(parsePersona("drill")).toBe(DEFAULT_PERSONA);
    expect(parsePersona("technical")).toBe(DEFAULT_PERSONA); // ids are upper case
  });
});

describe("personas", () => {
  it("defaults to the calm technical style", () => {
    expect(DEFAULT_PERSONA).toBe("TECHNICAL");
  });

  it("names the strict style as an opt-in", () => {
    expect(PERSONA_LABELS.STRICT).toMatch(/opt-in/i);
    expect(PERSONA_LABELS.TECHNICAL).not.toMatch(/opt-in/i);
  });

  it("keeps the cookie name fixed", () => {
    expect(PERSONA_COOKIE).toBe("fc.persona");
  });
});

describe("personaPromptLines", () => {
  it("adds nothing for the default, so its prompt is unchanged", () => {
    expect(personaPromptLines("TECHNICAL")).toEqual([]);
  });

  it("adds one wording-only line for each other persona", () => {
    for (const persona of PERSONAS.filter((id) => id !== DEFAULT_PERSONA)) {
      const lines = personaPromptLines(persona);
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatch(/wording/i);
      expect(lines[0]).toMatch(/safety/i);
      expect(lines[0]).not.toMatch(/\n/);
    }
  });

  it("never lets the strict style push through pain", () => {
    const [line] = personaPromptLines("STRICT");
    expect(line).toMatch(/never urge (them|the user) to train through pain/i);
  });

  it("never lets the strict style insult or shame", () => {
    const [line] = personaPromptLines("STRICT");
    expect(line).toMatch(/never (insult|shame|mock)/i);
  });
});
