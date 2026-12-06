// A chat reply must never end half-way through a sentence (#287). The providers say when
// they stopped early (providers.ts adds the note); this is the backstop for any reply that
// still ends on a word, a number or a mark that expects more, whatever the reason.
import { TRUNCATION_NOTE } from "./providers";

// A mark that always expects more: a comma, semicolon, colon, dash, ellipsis or an open bracket.
const OPEN_END = /[,;:(\-\u2013\u2014\u2026]$/u;
// A word or number at the end.
const WORD_END = /[\p{L}\p{N}]$/u;
// A last line that is a list item ("- Squats", "1. Rows"): a list item rarely has a full
// stop, so ending on a word there is a finished reply. A cut inside a list item is not
// caught; that is the accepted false negative (a false note on every list is worse).
const LIST_ITEM = /^\s*(?:[-*\u2022]|\d+[.)])\s/u;

export function endsMidSentence(text: string): boolean {
  const trimmed = text.trimEnd();
  if (OPEN_END.test(trimmed)) return true;
  if (!WORD_END.test(trimmed)) return false;
  const lastLine = trimmed.slice(trimmed.lastIndexOf("\n") + 1);
  return !LIST_ITEM.test(lastLine);
}

// The text with the cut-short note added when it ends mid-sentence, otherwise unchanged.
export function withCutNote(text: string): string {
  return endsMidSentence(text) ? `${text.trimEnd()}${TRUNCATION_NOTE}` : text;
}
