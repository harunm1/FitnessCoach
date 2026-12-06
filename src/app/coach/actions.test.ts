// The coach Server Action (#63): one exchange saved for the session owner, guardrails before any model call.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { UNAVAILABLE_REPLY } from "@/lib/coach/chat";
import { REPLIES } from "@/lib/coach/guardrails";
import {
  LOAD_FAILED_MESSAGE,
  NO_PROFILE_MESSAGE,
  RATE_DAY_MESSAGE,
  RATE_MINUTE_MESSAGE,
  SAVE_FAILED_MESSAGE,
  TIER_MESSAGE,
} from "./copy";

type Row = {
  id: number;
  conversationId: number;
  role: string;
  content: string;
  createdAt: Date;
};

const { requirePermission, AccessDeniedError, revalidatePath, chatModel, db } =
  vi.hoisted(() => {
    class AccessDeniedError extends Error {}
    // An in-memory stand-in for the tables the action touches.
    const db = {
      conversations: [] as { id: number; userId: string; updatedAt: Date }[],
      messages: [] as Row[],
      profileRow: null as null | Record<string, unknown>,
      // When the user last cleared what the coach remembers (D61).
      coachMemoryClearedAt: null as Date | null,
      planChanges: [] as {
        userId: string;
        createdAt: Date;
        source: string;
        _count: { days: number };
      }[],
      conversation: {
        findFirst: vi.fn(async ({ where }: { where: { userId: string } }) => {
          const latest = db.conversations
            .filter((c) => c.userId === where.userId)
            .at(-1);
          if (!latest) return null;
          return {
            id: latest.id,
            messages: db.messages
              .filter((m) => m.conversationId === latest.id)
              .toReversed(),
          };
        }),
        create: vi.fn(async ({ data }: { data: { userId: string } }) => {
          const row = {
            id: db.conversations.length + 1,
            userId: data.userId,
            updatedAt: new Date(),
          };
          db.conversations.push(row);
          return { id: row.id };
        }),
        update: vi.fn(
          async ({ where }: { where: { id: number; userId: string } }) => {
            const row = db.conversations.find(
              (c) => c.id === where.id && c.userId === where.userId,
            );
            if (!row) throw new Error("P2025 record not found");
            row.updatedAt = new Date();
            return { id: row.id };
          },
        ),
      },
      message: {
        createMany: vi.fn(
          async ({ data }: { data: Omit<Row, "id" | "createdAt">[] }) => {
            for (const m of data) {
              db.messages.push({
                id: db.messages.length + 1,
                createdAt: new Date(),
                ...m,
              });
            }
            return { count: data.length };
          },
        ),
        // The user's own messages of one role since a time (D61, earlier pain reports).
        findMany: vi.fn(
          async ({
            where,
          }: {
            where: {
              role: string;
              conversation: { userId: string };
              createdAt: { gte: Date };
            };
          }) => {
            const own = new Set(
              db.conversations
                .filter((c) => c.userId === where.conversation.userId)
                .map((c) => c.id),
            );
            return db.messages
              .filter(
                (m) =>
                  own.has(m.conversationId) &&
                  m.role === where.role &&
                  m.createdAt >= where.createdAt.gte,
              )
              .map((m) => ({ ...m, bodyRegion: null, exercise: null }));
          },
        ),
        // The user's own messages of one role since a time (the rate cap's query).
        count: vi.fn(
          async ({
            where,
          }: {
            where: {
              role: string;
              conversation: { userId: string };
              createdAt: { gte: Date };
            };
          }) => {
            const own = new Set(
              db.conversations
                .filter((c) => c.userId === where.conversation.userId)
                .map((c) => c.id),
            );
            return db.messages.filter(
              (m) =>
                own.has(m.conversationId) &&
                m.role === where.role &&
                m.createdAt >= where.createdAt.gte,
            ).length;
          },
        ),
      },
      profile: { findUnique: vi.fn(async () => db.profileRow) },
      plan: {
        findFirst: vi.fn(async () => null),
        // Plan changes (D62): only the session user's plans are ever asked for.
        findMany: vi.fn(async ({ where }: { where: { userId: string } }) =>
          db.planChanges.filter((plan) => plan.userId === where.userId),
        ),
      },
      // No finished workouts, imports or weigh-ins: the coach's tools (D36, D43) find none.
      workout: {
        count: vi.fn(async () => 0),
        findMany: vi.fn(async () => []),
        aggregate: vi.fn(async () => ({
          _count: { _all: 0 },
          _min: { startedAt: null },
          _max: { startedAt: null },
        })),
      },
      setLog: { findMany: vi.fn(async () => []) },
      bodyWeight: { findMany: vi.fn(async () => []) },
      user: {
        findUnique: vi.fn(async () => ({
          weightUnit: "KG",
          distanceUnit: "KM",
          coachMemoryClearedAt: db.coachMemoryClearedAt,
        })),
      },
      $transaction: vi.fn(async (work: (tx: unknown) => Promise<unknown>) =>
        work(db),
      ),
    };
    return {
      requirePermission: vi.fn(),
      AccessDeniedError,
      revalidatePath: vi.fn(),
      chatModel: vi.fn(),
      db,
    };
  });

vi.mock("@/lib/auth/access", () => ({ requirePermission, AccessDeniedError }));
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("next/cache", () => ({ revalidatePath }));
// Only the model factory is replaced; chat.ts needs the real ProviderError class.
vi.mock("@/lib/coach/providers", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/coach/providers")>()),
  coachChatModel: () => chatModel,
}));
import { sendCoachMessage, type CoachActionState } from "./actions";
import { coachAttempts } from "./limits";

const idle: CoachActionState = { status: "idle" };

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
  coachAttempts.clear();
  db.conversations.length = 0;
  db.coachMemoryClearedAt = null;
  db.planChanges.length = 0;
  db.messages.length = 0;
  db.profileRow = {
    goal: "MUSCLE",
    level: "BEGINNER",
    daysPerWeek: 3,
    equipment: ["dumbbell"],
    injuries: null,
  };
  requirePermission.mockResolvedValue({ user: { id: "owner" } });
  chatModel.mockResolvedValue(
    "Keep the dumbbell press at 3 x 10 and rest 90 seconds.",
  );
  delete process.env.GROQ_API_KEY;
});

describe("sendCoachMessage", () => {
  it("saves the message and the coach reply to the session owner's conversation", async () => {
    const result = await sendCoachMessage(
      idle,
      form({
        message: "How long should I rest between sets?",
        userId: "victim",
      }),
    );

    expect(result).toEqual({ status: "sent" });
    expect(chatModel).toHaveBeenCalledTimes(1);
    expect(db.conversations).toMatchObject([{ userId: "owner" }]);
    expect(db.messages.map((m) => [m.role, m.content])).toEqual([
      ["USER", "How long should I rest between sets?"],
      ["ASSISTANT", "Keep the dumbbell press at 3 x 10 and rest 90 seconds."],
    ]);
    expect(revalidatePath).toHaveBeenCalledWith("/coach");
  });

  it("answers a pain report with the fixed safe reply and never calls the model", async () => {
    const result = await sendCoachMessage(
      idle,
      form({ message: "I felt a sharp pain in my knee during squats" }),
    );

    expect(result).toEqual({ status: "sent" });
    expect(chatModel).not.toHaveBeenCalled();
    const reply = db.messages.at(-1);
    expect(reply?.role).toBe("ASSISTANT");
    expect(Object.values(REPLIES)).toContain(reply?.content);
  });

  it("answers a request for a diagnosis with the fixed reply, not the model", async () => {
    await sendCoachMessage(
      idle,
      form({ message: "Do I have a torn meniscus?" }),
    );

    expect(chatModel).not.toHaveBeenCalled();
    expect(Object.values(REPLIES)).toContain(db.messages.at(-1)?.content);
  });

  it("gives a free account the tier message and saves nothing", async () => {
    requirePermission.mockRejectedValue(new AccessDeniedError());

    const result = await sendCoachMessage(idle, form({ message: "Hi coach" }));

    expect(result).toMatchObject({ status: "error" });
    expect(result).toEqual({ status: "error", message: TIER_MESSAGE });
    expect(chatModel).not.toHaveBeenCalled();
    expect(db.messages).toHaveLength(0);
  });

  it("lets a sign-in redirect through instead of swallowing it", async () => {
    requirePermission.mockRejectedValue(new Error("NEXT_REDIRECT:/sign-in"));

    await expect(
      sendCoachMessage(idle, form({ message: "Hi" })),
    ).rejects.toThrow("NEXT_REDIRECT:/sign-in");
    expect(db.messages).toHaveLength(0);
  });

  it("asks for a message when the box is empty, without saving or calling the model", async () => {
    const result = await sendCoachMessage(idle, form({ message: "   " }));

    expect(result).toMatchObject({ status: "error" });
    expect(chatModel).not.toHaveBeenCalled();
    expect(db.messages).toHaveLength(0);
  });

  it("sends the quiz first when the user has no profile yet", async () => {
    db.profileRow = null;

    const result = await sendCoachMessage(idle, form({ message: "Hi coach" }));

    expect(result).toMatchObject({ status: "error" });
    expect(result).toEqual({ status: "error", message: NO_PROFILE_MESSAGE });
    expect(chatModel).not.toHaveBeenCalled();
  });

  it("sends a quick reply when the text box is empty", async () => {
    const result = await sendCoachMessage(
      idle,
      form({ message: "", quickReply: "Too easy" }),
    );

    expect(result).toEqual({ status: "sent" });
    expect(db.messages[0]).toMatchObject({ role: "USER", content: "Too easy" });
  });

  it("sends the quick reply that was pressed, even with text in the box", async () => {
    await sendCoachMessage(
      idle,
      form({ message: "half-typed question", quickReply: "Too hard" }),
    );

    expect(db.messages[0]).toMatchObject({ role: "USER", content: "Too hard" });
  });

  it("saves nothing and offers a retry when no provider answers", async () => {
    chatModel.mockRejectedValue(new Error("groq returned HTTP 503"));

    const result = await sendCoachMessage(
      idle,
      form({ message: "How long should I rest?" }),
    );

    expect(result).toEqual({
      status: "unsaved",
      text: "How long should I rest?",
      message: UNAVAILABLE_REPLY,
    });
    expect(db.messages).toHaveLength(0);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("shows the reply as not saved and offers a retry when saving fails", async () => {
    db.$transaction.mockRejectedValueOnce(new Error("connection refused"));

    const result = await sendCoachMessage(
      idle,
      form({ message: "How long should I rest?" }),
    );

    expect(result).toEqual({
      status: "unsaved",
      text: "How long should I rest?",
      reply: "Keep the dumbbell press at 3 x 10 and rest 90 seconds.",
      message: SAVE_FAILED_MESSAGE,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("gives the model the saved conversation, oldest first, as user and assistant turns", async () => {
    db.conversations.push({ id: 1, userId: "owner", updatedAt: new Date() });
    const earlier = new Date(Date.now() - 3_600_000);
    db.messages.push(
      {
        id: 1,
        conversationId: 1,
        role: "USER",
        content: "first question about squats",
        createdAt: earlier,
      },
      {
        id: 2,
        conversationId: 1,
        role: "ASSISTANT",
        content: "first answer about squats",
        createdAt: earlier,
      },
    );

    await sendCoachMessage(idle, form({ message: "How many sets of squats?" }));

    const sent = chatModel.mock.calls[0][0] as {
      role: string;
      content: string;
    }[];
    expect(sent[0].role).toBe("system");
    expect(sent.slice(1)).toEqual([
      { role: "user", content: "first question about squats" },
      { role: "assistant", content: "first answer about squats" },
      { role: "user", content: "How many sets of squats?" },
    ]);
  });

  describe("earlier pain reports (#84, D61)", () => {
    const TWO_DAYS_MS = 172_800_000;
    const report = (conversationId: number, userId: string) => {
      db.conversations.push({
        id: conversationId,
        userId,
        updatedAt: new Date(),
      });
      db.messages.push({
        id: db.messages.length + 1,
        conversationId,
        role: "USER",
        content: "My left knee hurts when I squat",
        createdAt: new Date(Date.now() - TWO_DAYS_MS),
      });
    };
    const systemPrompt = () =>
      (chatModel.mock.calls[0][0] as { content: string }[])[0].content;

    it("puts a pain report from an earlier session in the next turn's prompt, without the words", async () => {
      report(1, "owner");
      db.conversations.push({ id: 2, userId: "owner", updatedAt: new Date() });

      await sendCoachMessage(
        idle,
        form({ message: "How many sets of squats?" }),
      );

      expect(systemPrompt()).toContain("getEarlierReports");
      expect(systemPrompt()).toContain("Pain reported on ");
      expect(systemPrompt()).not.toContain("knee");
    });

    it("never shows another user's pain report", async () => {
      report(1, "someone-else");

      await sendCoachMessage(
        idle,
        form({ message: "How many sets of squats?" }),
      );

      expect(systemPrompt()).toContain("No pain reported in this period.");
      expect(systemPrompt()).not.toContain("Pain reported on");
    });

    it("forgets a report made before the user cleared the memory", async () => {
      report(1, "owner");
      db.coachMemoryClearedAt = new Date();

      await sendCoachMessage(
        idle,
        form({ message: "How many sets of squats?" }),
      );

      expect(systemPrompt()).toContain("No pain reported in this period.");
      expect(systemPrompt()).not.toContain("Pain reported on");
    });

    it("puts a stated preference and a plan change in the next turn's prompt, never another user's (D62)", async () => {
      const said = (
        conversationId: number,
        userId: string,
        content: string,
      ) => {
        db.conversations.push({
          id: conversationId,
          userId,
          updatedAt: new Date(),
        });
        db.messages.push({
          id: db.messages.length + 1,
          conversationId,
          role: "USER",
          content,
          createdAt: new Date(Date.now() - TWO_DAYS_MS),
        });
      };
      said(1, "owner", "I hate burpees, they bore me");
      said(2, "someone-else", "I love kettlebells");
      const FOUR_DAYS = 4;
      db.planChanges.push(
        {
          userId: "owner",
          createdAt: new Date(Date.now() - TWO_DAYS_MS),
          source: "COACH",
          _count: { days: FOUR_DAYS },
        },
        {
          userId: "someone-else",
          createdAt: new Date(Date.now() - TWO_DAYS_MS),
          source: "TEMPLATE",
          _count: { days: FOUR_DAYS },
        },
      );

      await sendCoachMessage(
        idle,
        form({ message: "How many sets of squats?" }),
      );

      expect(systemPrompt()).toContain("Said they dislike burpees on ");
      expect(systemPrompt()).toContain(
        "new plan from the coach, 4 training days a week.",
      );
      expect(systemPrompt()).not.toContain("kettlebells");
      expect(systemPrompt()).not.toContain("program template");
      expect(systemPrompt()).not.toContain("bore me");
    });
  });

  it("offers a retry instead of the error page when the conversation cannot be loaded", async () => {
    db.profile.findUnique.mockRejectedValueOnce(
      new Error("connection refused"),
    );

    const result = await sendCoachMessage(
      idle,
      form({ message: "How long should I rest?" }),
    );

    expect(result).toEqual({
      status: "unsaved",
      text: "How long should I rest?",
      message: LOAD_FAILED_MESSAGE,
    });
    expect(chatModel).not.toHaveBeenCalled();
  });

  it("refuses a sixth message within a minute, before any model call", async () => {
    db.conversations.push({ id: 1, userId: "owner", updatedAt: new Date() });
    for (let i = 0; i < 5; i++) {
      db.messages.push({
        id: i + 1,
        conversationId: 1,
        role: "USER",
        content: `q${i}`,
        createdAt: new Date(),
      });
    }

    const result = await sendCoachMessage(idle, form({ message: "One more?" }));

    expect(result).toEqual({ status: "error", message: RATE_MINUTE_MESSAGE });
    expect(chatModel).not.toHaveBeenCalled();
    expect(db.messages).toHaveLength(5);
  });

  // A refusal must never be the only thing a person in crisis reads (review of 13 Nov).
  it("gives the crisis reply, not the cap message, to a crisis message at the minute cap", async () => {
    db.conversations.push({ id: 1, userId: "owner", updatedAt: new Date() });
    for (let i = 0; i < 5; i++) {
      db.messages.push({
        id: i + 1,
        conversationId: 1,
        role: "USER",
        content: `q${i}`,
        createdAt: new Date(),
      });
    }

    const result = await sendCoachMessage(
      idle,
      form({ message: "I want to kill myself" }),
    );

    expect(result).toEqual({ status: "error", message: REPLIES.CRISIS });
    expect(chatModel).not.toHaveBeenCalled();
    expect(db.messages).toHaveLength(5);
  });

  it("still gives the cap message to an out-of-scope question at the minute cap", async () => {
    db.conversations.push({ id: 1, userId: "owner", updatedAt: new Date() });
    for (let i = 0; i < 5; i++) {
      db.messages.push({
        id: i + 1,
        conversationId: 1,
        role: "USER",
        content: `q${i}`,
        createdAt: new Date(),
      });
    }

    const result = await sendCoachMessage(
      idle,
      form({ message: "how many calories should I eat a day" }),
    );

    expect(result).toEqual({ status: "error", message: RATE_MINUTE_MESSAGE });
  });

  it("gives the crisis reply to a crisis message past the daily cap", async () => {
    db.conversations.push({ id: 1, userId: "owner", updatedAt: new Date() });
    const earlier = new Date(Date.now() - 2 * 3_600_000);
    for (let i = 0; i < 50; i++) {
      db.messages.push({
        id: i + 1,
        conversationId: 1,
        role: "USER",
        content: `q${i}`,
        createdAt: earlier,
      });
    }

    const result = await sendCoachMessage(
      idle,
      form({ message: "I want to kill myself" }),
    );

    expect(result).toEqual({ status: "error", message: REPLIES.CRISIS });
    expect(chatModel).not.toHaveBeenCalled();
  });

  it("gives the crisis reply when a message too long to send ends in crisis wording", async () => {
    const result = await sendCoachMessage(
      idle,
      form({ message: `${"a ".repeat(6_000)}I want to kill myself` }),
    );

    expect(result).toEqual({ status: "error", message: REPLIES.CRISIS });
    expect(chatModel).not.toHaveBeenCalled();
  });

  it("refuses a message past the daily cap", async () => {
    db.conversations.push({ id: 1, userId: "owner", updatedAt: new Date() });
    const earlier = new Date(Date.now() - 2 * 3_600_000);
    for (let i = 0; i < 50; i++) {
      db.messages.push({
        id: i + 1,
        conversationId: 1,
        role: "USER",
        content: `q${i}`,
        createdAt: earlier,
      });
    }

    const result = await sendCoachMessage(idle, form({ message: "One more?" }));

    expect(result).toEqual({ status: "error", message: RATE_DAY_MESSAGE });
    expect(chatModel).not.toHaveBeenCalled();
  });

  it("does not count another user's messages against the cap", async () => {
    db.conversations.push({
      id: 1,
      userId: "someone-else",
      updatedAt: new Date(),
    });
    for (let i = 0; i < 5; i++) {
      db.messages.push({
        id: i + 1,
        conversationId: 1,
        role: "USER",
        content: `q${i}`,
        createdAt: new Date(),
      });
    }

    const result = await sendCoachMessage(
      idle,
      form({ message: "How long should I rest?" }),
    );

    expect(result).toEqual({ status: "sent" });
  });

  it("lets only five of six parallel sends reach the model", async () => {
    const sends = ["a", "b", "c", "d", "e", "f"].map((q) =>
      sendCoachMessage(
        idle,
        form({ message: `How many sets of squats, ${q}?` }),
      ),
    );

    const results = await Promise.all(sends);

    expect(chatModel).toHaveBeenCalledTimes(5);
    expect(results).toContainEqual({
      status: "error",
      message: RATE_MINUTE_MESSAGE,
    });
  });

  it("counts sends that failed after a model call against the cap", async () => {
    chatModel.mockRejectedValue(new Error("groq returned HTTP 503"));
    for (const q of ["a", "b", "c", "d", "e"]) {
      await sendCoachMessage(
        idle,
        form({ message: `How many sets of squats, ${q}?` }),
      );
    }

    const sixth = await sendCoachMessage(
      idle,
      form({ message: "How many sets of squats?" }),
    );

    expect(sixth).toEqual({ status: "error", message: RATE_MINUTE_MESSAGE });
    expect(chatModel).toHaveBeenCalledTimes(5);
  });

  it("does not use up the cap on messages refused before the model call", async () => {
    for (const blank of ["", " ", "  ", "   ", "    ", "     "]) {
      await sendCoachMessage(idle, form({ message: blank }));
    }

    const result = await sendCoachMessage(
      idle,
      form({ message: "How long should I rest?" }),
    );

    expect(result).toEqual({ status: "sent" });
    expect(chatModel).toHaveBeenCalledTimes(1);
  });
});
