// #173, D55: the exercise panel's chat answers a video request itself, and no web
// address a model writes reaches the user.
import { describe, expect, it, vi } from "vitest";
import { answerExerciseQuestion } from "./exerciseChat";
import { exerciseVideoReply } from "../exercises/videoLink";

describe("answerExerciseQuestion", () => {
  it("answers a video request with the exercise's link reply and no model call", async () => {
    const ask = vi.fn<() => Promise<string>>();
    const reply = await answerExerciseQuestion(
      "Barbell Squat",
      "got a video for this?",
      ask,
    );
    expect(reply).toBe(exerciseVideoReply("Barbell Squat"));
    expect(ask).not.toHaveBeenCalled();
  });

  it("leaves a pain report that mentions a video to the model, as before", async () => {
    const ask = vi.fn<() => Promise<string>>().mockResolvedValue("Stop now.");
    await answerExerciseQuestion(
      "Barbell Squat",
      "sharp pain in my knee on squats, any video?",
      ask,
    );
    expect(ask).toHaveBeenCalledOnce();
  });

  it("removes a web address the model wrote", async () => {
    const ask = vi
      .fn<() => Promise<string>>()
      .mockResolvedValue(
        "Keep your chest up. More at https://example.com/squat now.",
      );
    const reply = await answerExerciseQuestion(
      "Barbell Squat",
      "how do I stay upright?",
      ask,
    );
    expect(reply).toBe("Keep your chest up. More at now.");
    expect(ask).toHaveBeenCalledOnce();
  });

  it("returns null for an empty model reply, as before", async () => {
    const ask = vi.fn<() => Promise<string>>().mockResolvedValue("   ");
    expect(
      await answerExerciseQuestion("Barbell Squat", "cue?", ask),
    ).toBeNull();
  });

  it("returns null when the reply is only an address", async () => {
    const ask = vi
      .fn<() => Promise<string>>()
      .mockResolvedValue("https://youtu.be/abc");
    expect(
      await answerExerciseQuestion("Barbell Squat", "cue?", ask),
    ).toBeNull();
  });
});

describe("answerExerciseQuestion limits", () => {
  // Second blind pass: address removal is quadratic on runs of tens of thousands of
  // spaces or brackets, so a reply over the length limit is refused before it.
  const HUGE_REPLY = 50_000;
  const FAST_ENOUGH_MS = 200;

  it("refuses an over-long reply before removing addresses", async () => {
    const ask = vi
      .fn<() => Promise<string>>()
      .mockResolvedValue(`a${" ".repeat(HUGE_REPLY)}b`);
    const started = performance.now();
    expect(
      await answerExerciseQuestion("Barbell Squat", "cue?", ask),
    ).toBeNull();
    expect(performance.now() - started).toBeLessThan(FAST_ENOUGH_MS);
  });

  it("leaves a crisis message that mentions a video to the model", async () => {
    const ask = vi.fn<() => Promise<string>>().mockResolvedValue("Reply.");
    await answerExerciseQuestion(
      "Barbell Squat",
      "I want to kill myself, send a video",
      ask,
    );
    expect(ask).toHaveBeenCalledOnce();
  });
});
