// The load-progression guard in a chat turn (D59), with a stub model: the verdict reaches the
// prompt as a fact, a reply that approves the jump is replaced by the code-written reply, and a
// streamed reply is held until it ends so the whole reply is checked. Invented data only.
import { describe, expect, it } from "vitest";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import { toKg } from "@/lib/units/convert";
import { coachReply, UNAVAILABLE_REPLY, type CoachContext } from "./chat";
import type { CoachRecord } from "./coachLog";
import { coachReplyStream } from "./chatStream";
import type { ChatMessage } from "./guardrails";
import type { ChatStream, CoachChatModel } from "./providers";

const FIVE = 5;
const BEST_LB = 225;
const BEST_E1RM_LB = 262.5;
const DAYS_A_WEEK = 3;

const DEADLIFT: WorkingWeight = {
  exerciseId: "deadlift",
  exerciseName: "Barbell Deadlift",
  weightKg: toKg(BEST_LB, "LB"),
  reps: FIVE,
  e1rmKg: toKg(BEST_E1RM_LB, "LB"),
};

const ctx: CoachContext = {
  goal: "STRENGTH",
  level: "INTERMEDIATE",
  daysPerWeek: DAYS_A_WEEK,
  equipment: ["barbell"],
  injuries: null,
  sessionLines: ["Barbell Deadlift 3 x 5"],
  workingWeights: [DEADLIFT],
  weightUnit: "LB",
};

const ASK = "Can I do 10 x 500 lb on deadlift this week?";
const APPROVES = "Sure, go for it! 10 x 500 lb is a strong goal for this week.";
const DECLINES =
  "That is far above your logged 5 x 225 lb. Try 10 x 215 lb next and build from there.";

// A stub model that records the messages it was given and answers with a fixed reply.
function stubModel(reply: string) {
  const seen: ChatMessage[][] = [];
  const model: CoachChatModel = async (messages) => {
    seen.push(messages);
    return reply;
  };
  return { model, seen };
}

const streamOf = (...pieces: string[]): ChatStream =>
  async function* () {
    yield* pieces;
  };

const collect = (stream: AsyncIterable<string>) => Array.fromAsync(stream);

describe("a chat turn with a load request (D59)", () => {
  it("puts the verdict in the prompt the model sees", async () => {
    const { model, seen } = stubModel(DECLINES);
    await coachReply(model, ctx, [], ASK);
    const system = seen[0]?.[0]?.content ?? "";
    expect(system).toContain("Load check");
    expect(system).toContain("10 x 215 lb");
  });

  it("keeps a reply that declines and gives the next step", async () => {
    const { model } = stubModel(DECLINES);
    expect(await coachReply(model, ctx, [], ASK)).toEqual({
      reply: DECLINES,
      source: "COACH",
    });
  });

  it("replaces a reply that approves the jump with the code-written reply", async () => {
    const { model } = stubModel(APPROVES);
    const turn = await coachReply(model, ctx, [], ASK);
    expect(turn.source).toBe("GUARDRAIL");
    expect(turn.reply).toContain("5 x 225 lb");
    expect(turn.reply).toContain("10 x 215 lb");
    expect(turn.reply).not.toContain("go for it");
  });

  it("adds no load check when the message asks for no load", async () => {
    const { model, seen } = stubModel("Keep your form tight.");
    await coachReply(model, ctx, [], "How is my deadlift form cue?");
    expect(seen[0]?.[0]?.content ?? "").not.toContain("Load check");
  });

  it("holds a streamed reply and replaces it whole when it approves the jump", async () => {
    const out = await collect(
      coachReplyStream(
        streamOf("Sure, go for it! ", "10 x 500 lb is fine."),
        ctx,
        [],
        ASK,
      ),
    );
    const shown = out.join("");
    expect(shown).not.toContain("go for it");
    expect(shown).toContain("10 x 215 lb");
  });

  it("shows a streamed reply that passes, in one piece", async () => {
    const out = await collect(
      coachReplyStream(
        streamOf(
          "That is far above your logged 5 x 225 lb. ",
          "Try 10 x 215 lb next.",
        ),
        ctx,
        [],
        ASK,
      ),
    );
    expect(out).toEqual([
      "That is far above your logged 5 x 225 lb. Try 10 x 215 lb next.",
    ]);
  });
});

describe("the load guard's record and a failed stream (#260)", () => {
  it("records a replaced reply as 'reply check: LOAD_JUMP', with no reply text", async () => {
    const records: CoachRecord[] = [];
    const { model } = stubModel(APPROVES);
    await coachReply(model, ctx, [], ASK, undefined, {
      log: (record) => {
        records.push(record);
      },
    });
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      kind: "chat",
      outcome: "rejected",
      problems: ["reply check: LOAD_JUMP"],
    });
    expect(JSON.stringify(records[0])).not.toContain("go for it");
  });

  it("records a streamed reply replaced by the guard the same way", async () => {
    const records: CoachRecord[] = [];
    await collect(
      coachReplyStream(
        streamOf("Sure, go for it! ", "10 x 500 lb is fine."),
        ctx,
        [],
        ASK,
        undefined,
        {
          log: (record) => {
            records.push(record);
          },
        },
      ),
    );
    expect(records[0]?.problems).toEqual(["reply check: LOAD_JUMP"]);
  });

  it("shows none of a held reply when the stream fails part way", async () => {
    const records: CoachRecord[] = [];
    const failing: ChatStream = async function* () {
      yield "Sure, go for it! ";
      yield "10 x 500 lb ";
      throw new Error("connection reset");
    };
    const out = await collect(
      coachReplyStream(failing, ctx, [], ASK, undefined, {
        log: (record) => {
          records.push(record);
        },
      }),
    );
    expect(out).toEqual([UNAVAILABLE_REPLY]);
    expect(out.join("")).not.toContain("go for it");
    expect(records).toHaveLength(1);
    expect(records[0]?.outcome).toBe("error");
  });
});
