// #173, D55: a video request in the /coach chat gets a fixed reply that points to the
// "How-to videos" link, so the model never writes a video address.
import { describe, expect, it, vi } from "vitest";
import { coachReply, type CoachContext } from "./chat";
import { coachReplyStream } from "./chatStream";
import { REPLIES } from "./guardrails";
import type { ChatStream, CoachChatModel } from "./providers";
import { COACH_VIDEO_REPLY } from "../exercises/videoLink";

const DAYS_PER_WEEK = 3;

const ctx: CoachContext = {
  goal: "MUSCLE",
  level: "BEGINNER",
  daysPerWeek: DAYS_PER_WEEK,
  equipment: ["barbell"],
  injuries: null,
  sessionLines: ["Barbell squat 3 x 5"],
};

describe("coachReply video requests (#173)", () => {
  it("answers a video request with the fixed reply and no model call", async () => {
    const model = vi.fn<CoachChatModel>();
    const turn = await coachReply(
      model,
      ctx,
      [],
      "Can you send me a video for the squat?",
    );
    expect(turn).toEqual({ reply: COACH_VIDEO_REPLY, source: "GUARDRAIL" });
    expect(model).not.toHaveBeenCalled();
  });

  it("answers a video request with no training word instead of the off-topic reply", async () => {
    const model = vi.fn<CoachChatModel>();
    const turn = await coachReply(model, ctx, [], "can you send me a video?");
    expect(turn).toEqual({ reply: COACH_VIDEO_REPLY, source: "GUARDRAIL" });
    expect(model).not.toHaveBeenCalled();
  });

  it("still stops on pain first when the message also asks for a video", async () => {
    const model = vi.fn<CoachChatModel>();
    const turn = await coachReply(
      model,
      ctx,
      [],
      "sharp pain in my knee on squats, is there a video to fix it?",
    );
    expect(turn).toEqual({ reply: REPLIES.PAIN_STOP, source: "GUARDRAIL" });
    expect(model).not.toHaveBeenCalled();
  });

  it("sends a question without a video request to the model", async () => {
    const model = vi.fn<CoachChatModel>().mockResolvedValue("Sit back.");
    const turn = await coachReply(model, ctx, [], "how deep should I squat?");
    expect(turn.source).toBe("COACH");
    expect(model).toHaveBeenCalledOnce();
  });
});

describe("streamed chat video requests (#173)", () => {
  it("the streamed path gets the same fixed reply and opens no stream", async () => {
    const stream = vi.fn<ChatStream>();
    const parts: string[] = [];
    for await (const part of coachReplyStream(
      stream,
      ctx,
      [],
      "any YouTube tutorial for deadlifts?",
    )) {
      parts.push(part);
    }
    expect(parts).toEqual([COACH_VIDEO_REPLY]);
    expect(stream).not.toHaveBeenCalled();
  });
});
