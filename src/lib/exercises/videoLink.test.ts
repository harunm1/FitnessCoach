import { describe, expect, it } from "vitest";
import {
  asksForVideo,
  COACH_VIDEO_REPLY,
  exerciseVideoReply,
  exerciseVideoSearchUrl,
  removeWebAddresses,
} from "./videoLink";

// Any web address: matches "https://x.y" and "www.x.y", rejects "Push-Up exercise form".
const ADDRESS = /https?:|www\./i;

describe("exerciseVideoSearchUrl", () => {
  it("builds a YouTube search for the exercise's form, encoded", () => {
    expect(exerciseVideoSearchUrl("Barbell Squat")).toBe(
      "https://www.youtube.com/results?search_query=Barbell%20Squat%20exercise%20form",
    );
  });

  it("encodes characters that would break the query", () => {
    const url = exerciseVideoSearchUrl("Butt Lift (Bridge) & Hold #2?");
    expect(url).toBe(
      "https://www.youtube.com/results?search_query=Butt%20Lift%20(Bridge)%20%26%20Hold%20%232%3F%20exercise%20form",
    );
    expect(new URL(url).searchParams.get("search_query")).toBe(
      "Butt Lift (Bridge) & Hold #2? exercise form",
    );
  });

  it("trims the name and always stays on youtube.com", () => {
    const url = new URL(exerciseVideoSearchUrl("  Push-Up  "));
    expect(url.origin).toBe("https://www.youtube.com");
    expect(url.searchParams.get("search_query")).toBe("Push-Up exercise form");
  });
});

describe("asksForVideo", () => {
  it.each([
    "Can you send me a video of this?",
    "any videos for the squat",
    "YouTube link please",
    "is there a tutorial?",
    "Show me a VIDEO",
  ])("matches a video request: %s", (text) => {
    expect(asksForVideo(text)).toBe(true);
  });

  it.each([
    "How do I keep my wrists aligned?",
    "show me how to squat",
    "what should I watch out for?",
    "videographer", // a word that only starts with "video"
  ])("leaves other questions to the model: %s", (text) => {
    expect(asksForVideo(text)).toBe(false);
  });
});

describe("video replies", () => {
  it("names the exercise and the link, with no web address", () => {
    const reply = exerciseVideoReply("Barbell Squat");
    expect(reply).toContain("Barbell Squat");
    expect(reply).toContain("How-to videos");
    expect(reply).not.toMatch(ADDRESS);
  });

  it("the /coach reply points to the link on each exercise, with no address", () => {
    expect(COACH_VIDEO_REPLY).toContain("How-to videos");
    expect(COACH_VIDEO_REPLY).not.toMatch(ADDRESS);
  });
});

describe("removeWebAddresses", () => {
  it("removes http, https and www addresses a model wrote", () => {
    expect(
      removeWebAddresses(
        "Watch https://youtu.be/abc123 or www.example.com/squat for form. Keep your chest up.",
      ),
    ).toBe("Watch or for form. Keep your chest up.");
  });

  it("removes a Markdown link's address and keeps its text", () => {
    expect(
      removeWebAddresses("See [this video](https://youtube.com/watch?v=x)."),
    ).toBe("See this video.");
  });

  it("removes YouTube addresses written without a scheme", () => {
    expect(
      removeWebAddresses("Try youtube.com/watch?v=abc or youtu.be/abc today."),
    ).toBe("Try or today.");
  });

  it("keeps the punctuation after an address and drops its brackets", () => {
    expect(
      removeWebAddresses(
        "See (https://youtu.be/x) for form. Then https://x.com/a. Next.",
      ),
    ).toBe("See for form. Then. Next.");
  });

  it("leaves dotted words that are not addresses alone", () => {
    const text =
      "Warm up.Push/pull day. See node.js/docs, file.txt/x and 3.5kg/day.";
    expect(removeWebAddresses(text)).toBe(text);
  });

  // The delta check's inputs: quadratic matching took 5 to 9 s on these (6 Dec).
  const LONG_DOTTED_RUN = 50_000;
  const LONG_REPEAT = 30_000;
  const FAST_ENOUGH_MS = 500;

  it("stays fast on a long dotted run", () => {
    const started = performance.now();
    removeWebAddresses(`${"a.".repeat(LONG_DOTTED_RUN)}/`);
    removeWebAddresses("a.a".repeat(LONG_REPEAT));
    expect(performance.now() - started).toBeLessThan(FAST_ENOUGH_MS);
  });

  it("leaves spacing and indentation alone where no address was", () => {
    const text = "Reps : 5\n   - sub item  ok";
    expect(removeWebAddresses(text)).toBe(text);
  });

  it("leaves a reply without an address unchanged", () => {
    const text = "Brace, then sit back.\nDrive through the floor.";
    expect(removeWebAddresses(text)).toBe(text);
  });
});
