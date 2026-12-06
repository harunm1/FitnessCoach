// getEarlierReports (#84, D61): pain the user reported in earlier conversations, so a later
// turn knows about it. Rebuilt from stored messages on every turn (nothing to go stale), only
// this user's, and only after the user last cleared it. A line gives the date and, from the
// exercise panel, the area and exercise; never the user's words, so old text cannot steer.
import type { PrismaClient } from "@/generated/prisma/client";
import { checkUserMessage } from "../guardrails";
import { dayLabel, daysBefore, lastDays } from "./period";
import type { ToolResult } from "./types";

export const EARLIER_REPORT_DAYS = 60;
export const MAX_EARLIER_REPORTS = 5;
// Enough recent messages to find the reports in; a user writes far fewer in 60 days.
const MAX_MESSAGES_READ = 500;
// Only the start of each message is screened, which bounds the work on every turn.
export const MAX_CHARS_CHECKED = 2000;

export type EarlierMessage = {
  content: string;
  createdAt: Date;
  bodyRegion: string | null;
  exerciseName: string | null;
};

export const NO_REPORTS_LINE = "No pain reported in this period.";
export const ASK_BEFORE_LOAD_LINE =
  "Ask how that area feels now before suggesting load for it.";

// The report lines alone, as Your data shows them (the coach also gets ASK_BEFORE_LOAD_LINE).
export const reportLinesOnly = (lines: string[]) =>
  lines.filter(
    (line) => line !== NO_REPORTS_LINE && line !== ASK_BEFORE_LOAD_LINE,
  );

// What the same deterministic screen the chat runs (D13) made of a message: a pain report,
// a warning sign such as chest pain or fainting (D15's red flags), or neither.
const REMEMBERED = {
  PAIN_STOP: "Pain",
  RED_FLAG: "Warning sign",
} as const;

function reportKind(text: string): string | null {
  const { action } = checkUserMessage(text.slice(0, MAX_CHARS_CHECKED));
  return action in REMEMBERED
    ? REMEMBERED[action as keyof typeof REMEMBERED]
    : null;
}

function reportLine(message: EarlierMessage, kind: string): string {
  const place = [message.bodyRegion, message.exerciseName].filter(Boolean);
  const where = place.length > 0 ? ` (${place.join(", ")})` : "";
  return `${kind} reported on ${dayLabel(message.createdAt)}${where}.`;
}

export function earlierReportsResult(
  messages: EarlierMessage[],
  now: Date,
): ToolResult {
  const reports = messages
    .map((message) => ({ message, kind: reportKind(message.content) }))
    .filter(
      (report): report is { message: EarlierMessage; kind: string } =>
        report.kind !== null,
    )
    .sort(
      (a, b) => b.message.createdAt.getTime() - a.message.createdAt.getTime(),
    )
    .slice(0, MAX_EARLIER_REPORTS);
  return {
    name: "getEarlierReports",
    period: lastDays(EARLIER_REPORT_DAYS, now),
    lines:
      reports.length === 0
        ? [NO_REPORTS_LINE]
        : [
            ...reports.map(({ message, kind }) => reportLine(message, kind)),
            ASK_BEFORE_LOAD_LINE,
          ],
  };
}

export type EarlierReportsDb = Pick<PrismaClient, "message" | "user">;

// The start of what the coach may read: the period's start, or the user's last clear.
async function readFrom(
  db: EarlierReportsDb,
  userId: string,
  now: Date,
): Promise<Date> {
  const periodStart = daysBefore(EARLIER_REPORT_DAYS, now);
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { coachMemoryClearedAt: true },
  });
  const cleared = user?.coachMemoryClearedAt;
  return cleared && cleared > periodStart ? cleared : periodStart;
}

// Only this user's rows; the user id comes from the session, never from the message (D43).
export async function getEarlierReports(
  db: EarlierReportsDb,
  userId: string,
  now: Date,
): Promise<ToolResult> {
  const rows = await db.message.findMany({
    where: {
      role: "USER",
      conversation: { userId },
      createdAt: { gte: await readFrom(db, userId, now) },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_MESSAGES_READ,
    select: {
      content: true,
      createdAt: true,
      bodyRegion: true,
      exercise: { select: { name: true } },
    },
  });
  return earlierReportsResult(
    rows.map((row) => ({
      content: row.content,
      createdAt: row.createdAt,
      bodyRegion: row.bodyRegion,
      exerciseName: row.exercise?.name ?? null,
    })),
    now,
  );
}
