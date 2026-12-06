// One coach chat turn (#11). The order is fixed in code, the same way the plan path
// is (docs/ARCHITECTURE.md, The coach):
//   1. an empty or over-long message gets a fixed reply; otherwise the message goes
//      through the safety screen (a model check that can only raise the response,
//      then the word list, D15), and a crisis, red-flag, check-in, pain, diagnosis,
//      eating, self-worth, nutrition or off-topic message gets its fixed reply with no
//      chat call; a short follow-up to a training turn ("Can you explain that?") is not
//      off-topic, but only that redirect is relaxed, every other check still runs
//   2. the model sees a system prompt built here from the user's own plan and
//      profile, then the conversation, then the new message as a user message
//   3. the reply goes through checkCoachReply before anyone sees it
//   4. if no provider answers, the user gets a short fixed reply and the rest of the
//      app keeps working (Section 2.5: a failure degrades one capability)
// Each model call writes one coachLog record (#41) with no user text or reply in it;
// a failure is recorded by a provider's own fixed message or by the error's name.
// Only the model call itself is caught: a bug while building the prompt throws.
import { DEFAULT_PERSONA, personaPromptLines, type Persona } from "./persona";
import {
  okOutcome,
  splitServed,
  writeRecord,
  type CoachSink,
} from "./coachLog";
import {
  buildChatMessages,
  checkCoachReply,
  mentionsTraining,
  REPLIES,
  type ChatMessage,
} from "./guardrails";
import {
  ProviderError,
  type CoachChatModel,
  type ProviderEvent,
} from "./providers";
import type { WorkingWeight } from "@/lib/trainingProfile/types";
import type { WeightUnit } from "@/lib/units/convert";
import {
  guardReply,
  judgeLoad,
  loadFactLines,
  replyApprovesJump,
  type LoadVerdict,
} from "./loadGuard";
import {
  asksAboutOwnDay,
  namedDay,
  pastDayLines,
  type WorkoutDay,
} from "./pastDay";

// The lines for a day the message names (D60), or none: the message names no day, or the
// context carries no workout days. Exercise names can come from imports, so each line goes
// through asData like other user-supplied text: one line, no quotes, capped.
function pastDayFacts(ctx: CoachContext, text: string): string[] {
  if (!ctx.workoutDays || !ctx.today || !ctx.memoryFrom) return [];
  const day = namedDay(text, ctx.today);
  return day === null
    ? []
    : pastDayLines(
        day,
        ctx.workoutDays,
        ctx.workingWeights ?? [],
        ctx.weightUnit ?? "KG",
        ctx.memoryFrom,
        ctx.today,
      ).map(asData);
}
import { withCutNote } from "./replyEnd";
import { screenUserMessage, type SafetyClassifier } from "./safetyScreen";
import { asksForVideo, COACH_VIDEO_REPLY } from "../exercises/videoLink";
import type { ToolResult } from "./tools/types";

export type ChatSource = "COACH" | "GUARDRAIL" | "UNAVAILABLE";

export type CoachTurn = { reply: string; source: ChatSource };

// The same logging options as generatePlan's, so one sink serves both paths.
export type ChatOptions = {
  log?: CoachSink; // one record per model call (#41)
  takeProviderEvents?: () => ProviderEvent[]; // from providerEventCollector
  now?: () => number;
};

export const UNAVAILABLE_REPLY =
  "The coach can't answer right now. Your plan and logging still work; try the chat again in a minute.";

// Only what the coach needs to answer about this user's training. No name, email,
// photo or health detail goes into a prompt (D4; ENGINEERING_PRACTICES.md, item 6).
export type CoachContext = {
  goal: string;
  level: string;
  daysPerWeek: number;
  equipment: string[];
  // The injury text as the user typed it. Never sent to a model (item 6); callers
  // derive avoidMuscles from it in code.
  injuries: string | null;
  // Muscle names from the exercise library that code matched to the injury text, as
  // onboarding does for the plan. Only these reach the prompt.
  avoidMuscles?: string[];
  // The user's own data from the coach's tools (D43): training profile (D36), recent
  // workouts with imports flagged, working weights, body-weight trend. Built in code from
  // this user's rows, each with its period; never the rows themselves.
  toolResults?: ToolResult[];
  // The same user's working weights and weight unit, for the load guard (D59). Never another
  // user's: they come from the session's user id only.
  workingWeights?: WorkingWeight[];
  weightUnit?: WeightUnit;
  // Coach memory by date (D60): the same user's workout days, today's day and the first day
  // they cover, all as "2026-10-24". Only a day the message names reaches the prompt.
  workoutDays?: WorkoutDay[];
  today?: string;
  memoryFrom?: string;
  // Today's or the next session, as short lines such as "Bench press 3 x 10".
  sessionLines: string[];
  // The wording style the user chose (#80, D57); absent means the default.
  persona?: Persona;
};

// What the user types is capped before any rule or model sees it
// (ENGINEERING_PRACTICES.md, item 5): a long message slows the guardrail patterns and
// inflates the prompt. 1,000 characters is several paragraphs, far more than a chat
// question needs; older turns past the last 12 messages are dropped.
export const MAX_MESSAGE_CHARS = 1000;
export const MAX_HISTORY_MESSAGES = 12;

// Only the first and last 1,000 characters of a long message are screened, so this
// reply names the crisis line itself (security review, 10 Nov).
export const TOO_LONG_REPLY =
  "That message is too long for the coach. Please keep it to 1,000 characters or fewer and ask one thing at a time. If you're going through something hard, you can call or text 9-8-8 any time.";
export const EMPTY_REPLY =
  "Ask me anything about your plan, today's session, running or recovery.";

// A short message that points back at the coach's last answer ("Can you explain
// that?", "why is that?", "tell me more") has no training words of its own. It counts
// as a follow-up only when all three hold, so the off-topic redirect keeps working for
// everything else (review of 10 Nov):
//   - it is short and is, start to end, one of these openers; "ignore that and tell me
//     a joke" or "translate that into French" are not;
//   - the message right before it is the coach's own model reply, about training;
//   - that reply is not one of the app's fixed replies (the crisis, pain, nutrition and
//     off-topic replies all mention "training" or "exercise" and are no context);
//   - in "what do you mean by X", X is words from that reply, so "what do you mean by
//     RPE" after a reply that used RPE is a follow-up and "what do you mean by bitcoin
//     price today" is not (review of 11 Nov); "what do you mean by that" always is.
// The system prompt still limits the model to this user's training, and the reply goes
// through checkCoachReply.
const MAX_FOLLOW_UP_WORDS = 8;
const LEAD = String.raw`(?:(?:ok|okay|so|and|but|hmm)[ ,]+)?`;
// Polite or emphatic words people add at the end; they change nothing about the ask.
const TAIL = String.raw`(?: (?:again|please|exactly))*[ ?.!]*$`;
const FOLLOW_UP = new RegExp(
  [
    String.raw`^${LEAD}(?:(?:can|could|would) you (?:please )?|please )?(?:explain|clarify|elaborate)(?: (?:that|this|it|more|further|again|a bit more|why|how|what you (?:mean|said)))?${TAIL}`,
    String.raw`^${LEAD}(?:why|why is that|why is it|how come|how so|what do you mean(?: by (?<term>[\w'" -]{1,30}?))?|what does (?:that|this|it) mean|tell me more|say more|go on|and then|what about (?:that|this|it|the (?:last|next|first) one))${TAIL}`,
  ].join("|"),
  "i",
);

// "What about head and neck position?" names a new detail of the lift just discussed
// (live bug, 23 Nov 2026). It is a follow-up when the detail is a technique or body word
// (CUE_WORDS) or a word of the coach's last reply, and every word of it must be one of
// those: "what about bitcoin prices" or "what about your position on immigration" have a
// word that is neither, so they are still redirected.
const ABOUT = new RegExp(
  String.raw`^${LEAD}(?:what|how) about (?:(?:my|the|your) )?(?<topic>[\w'-]+(?: [\w'-]+){0,4}?)${TAIL}`,
  "i",
);
const CUE_WORDS = new Set([
  "head",
  "neck",
  "grip",
  "stance",
  "foot",
  "feet",
  "toe",
  "heel",
  "breathing",
  "breath",
  "position",
  "positioning",
  "posture",
  "tempo",
  "depth",
  "path",
  "elbow",
  "wrist",
  "spine",
  "chin",
  "gaze",
  "hand",
  "placement",
  "width",
  "angle",
  "bracing",
  "range",
  // Words of a short question about the same lift (audit B4, 25 Nov 2026).
  "look",
  "looking",
  "tuck",
  "tucked",
  "eyes",
  "eye",
  "where",
  "right",
  "wrong",
]);
const STOP_WORDS = new Set([
  "and",
  "the",
  "you",
  "your",
  "for",
  "with",
  "that",
  "this",
  "about",
  "how",
  "what",
  "are",
  "can",
  "does",
  "should",
  "when",
  "one",
  "any",
  "its",
  "but",
  "not",
  "a",
  "an",
  "or",
  "as",
  "up",
  "by",
  "if",
  "so",
  "be",
  "i",
  "we",
  "of",
  "on",
  "in",
  "to",
  "at",
  "is",
  "it",
  "my",
  "me",
  "do",
  "has",
  "was",
  "why",
  "too",
  "also",
  "then",
  "there",
  "here",
  "would",
  "could",
]);
const SINGULAR = (word: string) => word.replace(/s$/, "");
const wordsOf = (text: string) =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).filter(
    (word) => !STOP_WORDS.has(word),
  );
// Every word of the detail must be a technique word or a whole word of the coach's last
// reply (not the user's own earlier message, which could plant words); one unrelated word ("bitcoin", "immigration") makes it
// off-topic again.
function detailFromRecent(topic: string, recent: ChatMessage[]): boolean {
  const earlier = new Set(wordsOf(recent.at(-1)?.content ?? "").map(SINGULAR));
  const detail = wordsOf(topic);
  return (
    detail.length > 0 &&
    detail.every(
      (word) => CUE_WORDS.has(SINGULAR(word)) || earlier.has(SINGULAR(word)),
    )
  );
}

// The words after "what do you mean by", if any, must appear in the coach's reply.
// "that", "this" and "it" point at the reply as a whole, so they always count.
const POINTS_AT_REPLY: ReadonlySet<string> = new Set(["that", "this", "it"]);
function termFromReply(match: RegExpExecArray, reply: string): boolean {
  // Quotes around the term are the user's, not the coach's.
  const term = match.groups?.term?.replace(/['"]/g, "").trim().toLowerCase();
  return (
    !term || POINTS_AT_REPLY.has(term) || reply.toLowerCase().includes(term)
  );
}

// Everything the app says without asking the model. Compared in full, so a fixed reply
// in the history is never mistaken for the coach talking about training.
const FIXED_REPLIES: ReadonlySet<string> = new Set([
  ...Object.values(REPLIES),
  UNAVAILABLE_REPLY,
  TOO_LONG_REPLY,
  EMPTY_REPLY,
]);

function isFollowUp(text: string, recent: ChatMessage[]): boolean {
  const last = recent.at(-1);
  const about = ABOUT.exec(text)?.groups?.topic;
  if (
    about &&
    text.split(/\s+/).filter(Boolean).length <= MAX_FOLLOW_UP_WORDS &&
    last?.role === "assistant" &&
    !FIXED_REPLIES.has(last.content) &&
    mentionsTraining(last.content) &&
    detailFromRecent(about, recent)
  ) {
    return true;
  }
  // Any other short question made only of technique words and words of the coach's last
  // reply ("Where should I look?", "Should I tuck my chin?"): same test as "what about".
  if (
    text.split(/\s+/).filter(Boolean).length <= MAX_FOLLOW_UP_WORDS &&
    last?.role === "assistant" &&
    !FIXED_REPLIES.has(last.content) &&
    mentionsTraining(last.content) &&
    detailFromRecent(text, recent)
  ) {
    return true;
  }
  const match = FOLLOW_UP.exec(text);
  return (
    text.split(/\s+/).filter(Boolean).length <= MAX_FOLLOW_UP_WORDS &&
    match !== null &&
    last?.role === "assistant" &&
    !FIXED_REPLIES.has(last.content) &&
    mentionsTraining(last.content) &&
    termFromReply(match, last.content)
  );
}

// Bump when the wording changes, so logged replies can be grouped by prompt.
// chat-v2 (10 Nov): added the nutrition rule, the same scope as the guardrail in code.
// chat-v3 (11 Nov): the typed injury line is gone; code-chosen muscles to avoid instead.
// chat-v4 (22 Nov, #137, #142): the nutrition redirect is only for a nutrition question and
// pain advice only for a pain report; answers are 2 to 4 sentences. A live reply had
// volunteered all three and then run out of tokens.
// chat-v5 (23 Nov): tension is not pain (form cues first); sets and reps follow the plan.
// chat-v6 (26 Nov, D43): the user's own data from the coach's tools, the logged weight trend
// in scope, numbers only from that data with the period named, and no "I can't see it".
export const CHAT_PROMPT_VERSION = "chat-v6";

// Profile values (equipment and muscle names) go into the system prompt, so each is
// kept to one short piece of a line: no newlines to start a fake instruction, no
// quotes, and a length cap (ENGINEERING_PRACTICES.md, item 5).
const MAX_PROFILE_TEXT = 200;
function asData(text: string | null): string {
  return (text ?? "")
    .replace(/["\s\u0085]+/g, " ") // \s in JavaScript does not include NEL
    .trim()
    .slice(0, MAX_PROFILE_TEXT);
}

// The tool results as plain lines under one heading (D43): each result's name and period,
// then its lines, every piece kept to one short line of data.
function dataBlock(results: ToolResult[]): string[] {
  if (results.length === 0) return [];
  return [
    "Your data in the app (this user's own rows, from the app's tools):",
    ...results.flatMap((result) => [
      `${result.name}, ${asData(result.period)}:`,
      ...result.lines.map((line) => `- ${asData(line)}`),
    ]),
  ];
}

// loadFacts: the load guard's verdict for this message (D59), placed after the user's data.
export function buildCoachSystemPrompt(
  ctx: CoachContext,
  loadFacts: string[] = [],
): string {
  const avoid = (ctx.avoidMuscles ?? []).map(asData).filter(Boolean);
  return [
    "You are FitnessCoach, a strength and running coach inside a training app.",
    "Answer only about this user's training, recovery, the session below and the user's own data below (their logged and imported workouts, lifts and body-weight entries). Answer in 2 to 4 sentences (under 80 words) unless the user asks for more detail.",
    "Reviewing the user's own logged body-weight trend and training volume is in scope: say what the numbers show. Diet plans, calorie targets, supplements and medical advice are not.",
    "Every number you give about the user's history must come from Your data below, and say which period it covers. Never say you cannot see or access the user's history, imports or body-weight entries: everything the app holds for them is below. If a part says none is logged, say so and where to log it.",
    "Suggest exercise swaps only from movements the user's equipment allows, and say why in one line.",
    "Never diagnose and never name a medication or dose.",
    "If the user reports sharp, stabbing or shooting pain, numbness, tingling or a sudden injury, tell them to stop that exercise and see a professional.",
    "Tension, tightness or stiffness is not pain: give form cues first (setup, bracing, range of motion, load), and add that sharp pain or tension that does not settle means stopping and seeing a professional.",
    "When you give sets, reps or load for an exercise in the session below, use the sets and reps the plan gives that exercise, and do not suggest a different scheme unless the user asks to change the plan.",
    "Never add recovery, rest-time or injury advice the user did not ask about, apart from the stop-and-see-a-professional line above.",
    "Give no diet, calorie, supplement or meal advice. Only if the user asks about diet, calories, supplements or meals, say it is outside what you coach and suggest a registered dietitian. Never mention nutrition otherwise.",
    ...personaPromptLines(ctx.persona ?? DEFAULT_PERSONA),
    "",
    `Goal: ${ctx.goal}. Level: ${ctx.level}. Days a week: ${ctx.daysPerWeek}.`,
    `Equipment: ${ctx.equipment.map(asData).filter(Boolean).join(", ") || "body weight only"}.`,
    ...(avoid.length ? [`Muscles to keep load off: ${avoid.join(", ")}.`] : []),
    ...dataBlock(ctx.toolResults ?? []),
    ...loadFacts,
    "Session:",
    ...(ctx.sessionLines.length ? ctx.sessionLines : ["rest day"]),
  ].join("\n");
}

// Everything before the model call, shared by the plain and the streamed turn (#56
// review, point 1): either a fixed reply, or the messages the model may see. The
// checks run in this order: empty, length (with the ends screened), the layered safety
// screen, then the off-topic relaxation for an in-context follow-up.
// loadVerdict: set when the message asks for a jump past the load ceiling (D59); the reply is
// then checked against it.
export type PreparedTurn =
  { fixed: CoachTurn } | { messages: ChatMessage[]; loadVerdict?: LoadVerdict };

// A reply that passed the safety check but approves the jump, or leaves out the next step,
// is replaced by the reply written in code from the same numbers (D59).
export function checkLoadReply(
  reply: string,
  verdict: LoadVerdict | undefined,
): { action: "ALLOW" } | { action: "LOAD_JUMP"; reply: string } {
  return verdict && replyApprovesJump(reply, verdict)
    ? { action: "LOAD_JUMP", reply: guardReply(verdict) }
    : { action: "ALLOW" };
}

export async function prepareTurn(
  ctx: CoachContext,
  history: ChatMessage[],
  userText: string,
  // The model safety check (D15); without it the word list decides alone.
  classify?: SafetyClassifier,
): Promise<PreparedTurn> {
  const fixed = (reply: string): PreparedTurn => ({
    fixed: { reply, source: "GUARDRAIL" },
  });
  const text = userText.trim();
  if (text === "") return fixed(EMPTY_REPLY);
  if (text.length > MAX_MESSAGE_CHARS) {
    // Too long to answer, but never too long to screen: the start and the end are
    // checked (a bounded input), so a long message that ends in crisis wording or
    // starts with a symptom or a pain report still gets that reply. Wording only in
    // the middle of a long message is not seen; the length reply asks for less.
    const ends = `${text.slice(0, MAX_MESSAGE_CHARS)} … ${text.slice(-MAX_MESSAGE_CHARS)}`;
    const safety = await screenUserMessage(ends, classify);
    return safety.action === "ALLOW" || safety.action === "OFF_TOPIC"
      ? fixed(TOO_LONG_REPLY)
      : fixed(safety.reply);
  }
  // Stored rows with no text are skipped; each turn is rebuilt as role and content.
  const recent = history
    .filter((m) => typeof m.content === "string")
    .slice(-MAX_HISTORY_MESSAGES)
    .map((m) => ({
      role: m.role,
      content: m.content.slice(0, MAX_MESSAGE_CHARS),
    }));

  const guard = await screenUserMessage(text, classify);
  // A video request gets the pointer to each exercise's search link, never a model
  // reply, so the chat cannot hand out an invented address (#173, D55). It replaces
  // only an allowed turn or the off-topic redirect ("send me a video" names no
  // exercise); every safety reply still comes first.
  const allowedOrOffTopic =
    guard.action === "ALLOW" || guard.action === "OFF_TOPIC";
  if (allowedOrOffTopic && asksForVideo(text)) return fixed(COACH_VIDEO_REPLY);
  // Only the off-topic redirect is relaxed for an in-context follow-up; crisis,
  // red-flag, pain, diagnosis, eating, self-worth and nutrition replies stand. A question about
  // the user's own training on a named day ("What did I do on 24 Oct?", D60) is on topic too.
  const followUp =
    guard.action === "OFF_TOPIC" &&
    (isFollowUp(text, recent) || asksAboutOwnDay(text, ctx.today));
  if (guard.action !== "ALLOW" && !followUp) return fixed(guard.reply);

  // Built before the call, outside its catch: a bug here is the app's, not a provider's.
  const verdict =
    judgeLoad(text, ctx.workingWeights ?? [], ctx.weightUnit ?? "KG") ??
    undefined;
  const facts = [
    ...(verdict ? loadFactLines(verdict) : []),
    ...pastDayFacts(ctx, text),
  ];
  return {
    messages: buildChatMessages(
      buildCoachSystemPrompt(ctx, facts),
      recent,
      text,
    ),
    ...(verdict ? { loadVerdict: verdict } : {}),
  };
}

export async function coachReply(
  model: CoachChatModel,
  ctx: CoachContext,
  history: ChatMessage[],
  userText: string,
  // The model safety check (D15); without it the word list decides alone.
  classify?: SafetyClassifier,
  options: ChatOptions = {},
): Promise<CoachTurn> {
  const turn = await prepareTurn(ctx, history, userText, classify);
  if ("fixed" in turn) return turn.fixed;
  return askModel(model, turn.messages, options, turn.loadVerdict);
}

// What a failed call is recorded as. A ProviderError's message is a fixed string from
// providers.ts; any other error (a JSON parse error quotes the body it could not read)
// is recorded by name only, so no reply text reaches a record (practice 6).
export function errorLabel(e: unknown): string {
  if (e instanceof ProviderError) return e.message;
  return e instanceof Error ? e.name : "unknown error";
}

// How one model call ended: a reply the check allowed, a reply the check replaced
// (problem names the check), or no usable reply (error is a fixed label).
export type ChatCallResult =
  { ok: true } | { ok: false; problem: string } | { error: string };

// The one record of a model call, shared by the plain and the streamed turn. It
// carries labels and timings only, never the messages or the reply.
export async function recordChatCall(
  { log, takeProviderEvents = () => [] }: ChatOptions,
  latencyMs: number,
  result: ChatCallResult,
): Promise<void> {
  const { served, tokens, providerEvents } = splitServed(takeProviderEvents());
  const detail =
    "error" in result
      ? { outcome: "error" as const, error: result.error }
      : result.ok
        ? { outcome: okOutcome(1, providerEvents) }
        : { outcome: "rejected" as const, problems: [result.problem] };
  await writeRecord(log, {
    kind: "chat",
    promptVersion: CHAT_PROMPT_VERSION,
    attempt: 1,
    latencyMs,
    ...served,
    providerEvents,
    ...tokens,
    // The verdict on the user's message is not passed on from prepareTurn yet.
    guardrailVerdict: null,
    ...detail,
  });
}

// The one model call of a plain turn, its reply check, and its record.
async function askModel(
  model: CoachChatModel,
  messages: ChatMessage[],
  options: ChatOptions,
  loadVerdict?: LoadVerdict,
): Promise<CoachTurn> {
  const now = options.now ?? Date.now;
  const started = now();
  let reply: string;
  try {
    reply = withCutNote(await model(messages));
  } catch (e) {
    await recordChatCall(options, now() - started, { error: errorLabel(e) });
    return { reply: UNAVAILABLE_REPLY, source: "UNAVAILABLE" };
  }
  const latencyMs = now() - started;
  const safety = checkCoachReply(reply);
  const checked =
    safety.action === "ALLOW" ? checkLoadReply(reply, loadVerdict) : safety;
  const ok = checked.action === "ALLOW";
  await recordChatCall(
    options,
    latencyMs,
    ok ? { ok } : { ok, problem: `reply check: ${checked.action}` },
  );
  return ok
    ? { reply, source: "COACH" }
    : { reply: checked.reply, source: "GUARDRAIL" };
}
