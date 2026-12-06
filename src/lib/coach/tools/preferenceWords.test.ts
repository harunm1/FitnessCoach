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

  it("gives each listed verb only the words up to the next one (verifier, #273)", () => {
    expect(preferencesIn("I like squats and I hate lunges")).toEqual([
      { label: "squats", stance: "like" },
      { label: "lunges", stance: "dislike" },
    ]);
  });

  it("skips a statement with a word that turns it around, rather than guess", () => {
    expect(preferencesIn("I'd rather not skip squats")).toEqual([]);
    expect(preferencesIn("I prefer to avoid squats")).toEqual([]);
    expect(preferencesIn("I like squats without a belt")).toEqual([]);
  });

  it("skips questions, whoever they are about", () => {
    expect(preferencesIn("Do I like squats?")).toEqual([]);
    expect(preferencesIn("Why do I hate cardio?")).toEqual([]);
    expect(preferencesIn("Why? I love squats")).toEqual([
      { label: "squats", stance: "like" },
    ]);
  });

  it("does not read 'runs' or a bare 'bench' as listed training", () => {
    expect(
      preferencesIn("I hate it when the gym runs out of dumbbells"),
    ).toEqual([{ label: "dumbbells", stance: "dislike" }]);
    expect(preferencesIn("I like the bench")).toEqual([]);
  });

  it("reads only the words after the verb", () => {
    expect(preferencesIn("After running, I love planks")).toEqual([
      { label: "planks", stance: "like" },
    ]);
  });
});
