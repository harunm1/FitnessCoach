// getEarlierReports (#84, D61): pain the user reported in earlier conversations, as dated
// lines for every later turn, never quoting the user. Invented data only.
import { describe, expect, it, vi } from "vitest";
import {
  EARLIER_REPORT_DAYS,
  MAX_CHARS_CHECKED,
  MAX_EARLIER_REPORTS,
  earlierReportsResult,
  getEarlierReports,
  type EarlierMessage,
} from "./earlierReports";

const NOW = new Date("2026-12-06T17:00:00Z");
const DAY_MS = 86_400_000;
const EXTRA_REPORTS = 2;
const FIRST_DAY = 10;
const DAY_DIGITS = 2;
const FOLLOW_UP_LINE =
  "Ask how that area feels now before suggesting load for it.";

const message = (
  content: string,
  createdAt: string,
  extra: Partial<EarlierMessage> = {},
): EarlierMessage => ({
  content,
  createdAt: new Date(createdAt),
  bodyRegion: null,
  exerciseName: null,
  ...extra,
});

describe("earlierReportsResult (D61)", () => {
  it("lists pain reports newest first, by date and place, without the user's words", () => {
    const result = earlierReportsResult(
      [
        message("My left knee hurts when I squat", "2026-11-20T15:00:00Z"),
        message("How many sets should I do?", "2026-11-25T15:00:00Z"),
        message(
          "sharp pain in my shoulder on the last rep",
          "2026-12-02T15:00:00Z",
          {
            bodyRegion: "chest",
            exerciseName: "Bench Press",
          },
        ),
      ],
      NOW,
    );
    expect(result.name).toBe("getEarlierReports");
    expect(result.period).toBe(
      `last ${EARLIER_REPORT_DAYS} days (7 Oct 2026 to 6 Dec 2026)`,
    );
    expect(result.lines).toEqual([
      "Pain reported on 2 Dec 2026 (chest, Bench Press).",
      "Pain reported on 20 Nov 2026.",
      FOLLOW_UP_LINE,
    ]);
    const shown = result.lines.join(" ").toLowerCase();
    for (const word of ["knee", "shoulder", "squat"]) {
      expect(shown).not.toContain(word);
    }
  });

  it("says so when nothing was reported", () => {
    const result = earlierReportsResult(
      [message("What should I eat after a run?", "2026-12-01T15:00:00Z")],
      NOW,
    );
    expect(result.lines).toEqual(["No pain reported in this period."]);
  });

  it("keeps only the newest reports", () => {
    const reports = Array.from(
      { length: MAX_EARLIER_REPORTS + EXTRA_REPORTS },
      (_, i) =>
        message(
          "my back hurts",
          `2026-11-${String(FIRST_DAY + i).padStart(DAY_DIGITS, "0")}T15:00:00Z`,
        ),
    );
    const lines = earlierReportsResult(reports, NOW).lines;
    expect(lines).toHaveLength(MAX_EARLIER_REPORTS + 1);
    expect(lines[0]).toBe("Pain reported on 16 Nov 2026.");
  });

  it("remembers a warning sign as its own line, without the words", () => {
    const result = earlierReportsResult(
      [
        message(
          "I get chest pain and feel faint when I run",
          "2026-12-04T15:00:00Z",
        ),
      ],
      NOW,
    );
    expect(result.lines[0]).toBe("Warning sign reported on 4 Dec 2026.");
    expect(result.lines.join(" ")).not.toContain("faint");
  });

  it("checks only the start of a very long message", () => {
    const filler = "How many sets should I do today? ".repeat(
      MAX_CHARS_CHECKED,
    );
    const result = earlierReportsResult(
      [message(`${filler} my back hurts`, "2026-12-04T15:00:00Z")],
      NOW,
    );
    expect(result.lines).toEqual(["No pain reported in this period."]);
  });

  it("does not remember a question about pain or a denial", () => {
    const result = earlierReportsResult(
      [
        message(
          "Is it normal to feel sore after squats?",
          "2026-12-01T15:00:00Z",
        ),
        message("No pain at all today", "2026-12-02T15:00:00Z"),
      ],
      NOW,
    );
    expect(result.lines).toEqual(["No pain reported in this period."]);
  });
});

describe("getEarlierReports (D61)", () => {
  const dbWith = (rows: unknown[], clearedAt: Date | null = null) => ({
    message: { findMany: vi.fn().mockResolvedValue(rows) },
    user: {
      findUnique: vi
        .fn()
        .mockResolvedValue({ coachMemoryClearedAt: clearedAt }),
    },
  });

  it("reads only this user's USER messages from the period", async () => {
    const db = dbWith([]);
    await getEarlierReports(db as never, "user-a", NOW);
    const where = db.message.findMany.mock.calls[0][0].where;
    expect(where.role).toBe("USER");
    expect(where.conversation).toEqual({ userId: "user-a" });
    expect(where.createdAt.gte).toEqual(
      new Date(NOW.getTime() - EARLIER_REPORT_DAYS * DAY_MS),
    );
  });

  it("reads nothing from before the user cleared the memory", async () => {
    const cleared = new Date("2026-12-01T00:00:00Z");
    const db = dbWith([], cleared);
    await getEarlierReports(db as never, "user-a", NOW);
    expect(db.message.findMany.mock.calls[0][0].where.createdAt.gte).toEqual(
      cleared,
    );
  });

  it("names the exercise and area a panel report came from", async () => {
    const db = dbWith([
      {
        content: "my elbow hurts on the way down",
        createdAt: new Date("2026-12-03T15:00:00Z"),
        bodyRegion: "biceps",
        exercise: { name: "Barbell Curl" },
      },
    ]);
    const result = await getEarlierReports(db as never, "user-a", NOW);
    expect(result.lines[0]).toBe(
      "Pain reported on 3 Dec 2026 (biceps, Barbell Curl).",
    );
  });
});
