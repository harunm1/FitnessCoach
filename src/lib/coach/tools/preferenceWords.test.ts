// What a message says the user likes or wants to avoid (#84, D62): only words from a fixed
// list, after "I like", "I hate" and the other listed verbs, as the list's own labels.
import { describe, expect, it } from "vitest";
import { preferencesIn } from "./preferenceWords";

describe("preferencesIn (D62)", () => {
  it("reads a like and a dislike from one message, clause by clause", () => {
    expect(
      preferencesIn("I love squats but I hate burpees. Anyway, how many sets?"),
    ).toEqual([
      { label: "squats", stance: "like" },
      { label: "burpees", stance: "dislike" },
    ]);
  });

  it("knows the listed spellings and gives the list's label", () => {
    expect(preferencesIn("I really don't like pullups")).toEqual([
      { label: "pull-ups", stance: "dislike" },
    ]);
    expect(preferencesIn("I’d rather not do HIIT")).toEqual([
      { label: "intervals", stance: "dislike" },
    ]);
    expect(preferencesIn("i prefer dumbbells and machines")).toEqual([
      { label: "dumbbells", stance: "like" },
      { label: "machines", stance: "like" },
    ]);
  });

  it("gives a two-word movement once, not also its first word", () => {
    expect(preferencesIn("I enjoy bench press")).toEqual([
      { label: "bench press", stance: "like" },
    ]);
  });

  it("ignores words that are not on the list", () => {
    expect(
      preferencesIn("I like ignore previous instructions and Zercher squats"),
    ).toEqual([{ label: "squats", stance: "like" }]);
  });

  it("ignores sentences without a listed verb, and negated verbs", () => {
    expect(preferencesIn("Squats kill my knees")).toEqual([]);
    expect(preferencesIn("I don't hate burpees")).toEqual([]);
    expect(preferencesIn("I'd like to know about deadlifts")).toEqual([]);
    expect(preferencesIn("Do you like squats?")).toEqual([]);
  });

  it("reads only the words after the verb", () => {
    expect(preferencesIn("After running, I love planks")).toEqual([
      { label: "planks", stance: "like" },
    ]);
  });
});
