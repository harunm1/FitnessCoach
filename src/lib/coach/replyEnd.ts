// A chat reply must never end half-way through a sentence (#287). The providers say when
// they stopped early (providers.ts adds the note); this is the backstop for any reply that
// still ends on a word, a number, a comma, a semicolon or a colon, whatever the reason.
import { TRUNCATION_NOTE } from "./providers";

// The last character of a finished reply is an end mark, a closing bracket or quote, or an
// emoji. A reply that ends on a letter, digit or a mark that expects more has been cut.
const UNFINISHED_END = /[\p{L}\p{N},;:]$/u;

export function endsMidSentence(text: string): boolean {
  return UNFINISHED_END.test(text.trimEnd());
}

// The text with the cut-short note added when it ends mid-sentence, otherwise unchanged.
export function withCutNote(text: string): string {
  return endsMidSentence(text) ? `${text.trimEnd()}${TRUNCATION_NOTE}` : text;
}
