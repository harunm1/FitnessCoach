// getStatedPreferences (#84, D62): what the user said they like or want to avoid, from their
// own chat messages, as the fixed list's labels with a date. The user's words never appear.
import type { PrismaClient } from "@/generated/prisma/client";
import { MEMORY_DAYS, memoryReadFrom } from "./memoryWindow";
import { dayLabel, lastDays } from "./period";
import { preferencesIn, type Stance } from "./preferenceWords";
import type { ToolResult } from "./types";

export const MAX_PREFERENCES = 8;
// Enough recent messages to find the statements in; a user writes far fewer in 60 days.
const MAX_MESSAGES_READ = 500;
// Only the start of each message is read, which bounds the work on every turn (as D61).
const MAX_CHARS_READ = 2000;

type SaidMessage = { content: string; createdAt: Date };
type Statement = { label: string; stance: Stance; createdAt: Date };

const RESPECT_LINE =
  "Respect these when suggesting exercises, and say so when a suggestion goes against one.";
const NO_PREFERENCES_LINE = "No preferences stated in this period.";

// The preference lines alone, for Your data: the coach-only lines are left out.
export const preferenceLinesOnly = (lines: string[]) =>
  lines.filter((line) => line !== RESPECT_LINE && line !== NO_PREFERENCES_LINE);

// The newest statement about each label, newest first; within one message the later wins.
function latestStatements(messages: SaidMessage[]): Statement[] {
  const statements = [...messages]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .flatMap((message) =>
      preferencesIn(message.content.slice(0, MAX_CHARS_READ))
        .reverse()
        .map((preference) => ({ ...preference, createdAt: message.createdAt })),
    );
  return statements.filter(
    (statement, i) =>
      statements.findIndex((other) => other.label === statement.label) === i,
  );
}

export function statedPreferencesResult(
  messages: SaidMessage[],
  now: Date,
): ToolResult {
  const statements = latestStatements(messages).slice(0, MAX_PREFERENCES);
  return {
    name: "getStatedPreferences",
    period: lastDays(MEMORY_DAYS, now),
    lines:
      statements.length === 0
        ? [NO_PREFERENCES_LINE]
        : [
            ...statements.map(
              ({ label, stance, createdAt }) =>
                `Said they ${stance} ${label} on ${dayLabel(createdAt)}.`,
            ),
            RESPECT_LINE,
          ],
  };
}

export type StatedPreferencesDb = Pick<PrismaClient, "message" | "user">;

// Only this user's rows; the user id comes from the session, never from the message (D43).
export async function getStatedPreferences(
  db: StatedPreferencesDb,
  userId: string,
  now: Date,
): Promise<ToolResult> {
  const rows = await db.message.findMany({
    where: {
      role: "USER",
      conversation: { userId },
      createdAt: { gte: await memoryReadFrom(db, userId, now) },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_MESSAGES_READ,
    select: { content: true, createdAt: true },
  });
  return statedPreferencesResult(rows, now);
}
