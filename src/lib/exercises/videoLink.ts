// How-to videos for an exercise (#173, D55). The link is a YouTube search built here from
// the library name, so no model ever writes a video address the user is sent to.

const SEARCH_BASE = "https://www.youtube.com/results?search_query=";
const SEARCH_SUFFIX = " exercise form";

export function exerciseVideoSearchUrl(exerciseName: string): string {
  return `${SEARCH_BASE}${encodeURIComponent(`${exerciseName.trim()}${SEARCH_SUFFIX}`)}`;
}

// A request for a video, by whole word: matches "send me a video", "any videos?",
// "YouTube link", "a tutorial"; rejects "show me how to squat", "watch out for",
// "videographer". https://regex101.com/?regex=%5Cb(videos%3F%7Cyoutube%7Ctutorials%3F)%5Cb&flags=i
const VIDEO_REQUEST = /\b(videos?|youtube|tutorials?)\b/i;

export function asksForVideo(text: string): boolean {
  return VIDEO_REQUEST.test(text);
}

// No address in either reply: the chat shows plain text, and the link on the page is
// the one place a video address comes from.
export function exerciseVideoReply(exerciseName: string): string {
  return `I don't pick videos, so I never send you a link I can't check. Use "How-to videos" for ${exerciseName.trim()}: it opens a YouTube search for this exercise's form.`;
}

export const COACH_VIDEO_REPLY =
  "I don't pick videos, so I never send you a link I can't check. Every exercise on your workout page and in Explore by muscle has a \"How-to videos\" link that opens a YouTube search for it.";

// A Markdown link: matches "[this video](https://youtube.com/x)" and keeps "this video";
// rejects "[note] (see above)". https://regex101.com/?regex=%5C%5B(%5B%5E%5C%5D%5D*)%5C%5D%5C((%3F%3Ahttps%3F%3A%5C%2F%5C%2F%7Cwww%5C.)%5B%5E)%5D*%5C)
const MARKDOWN_LINK = /\[([^\]]*)\]\((?:https?:\/\/|www\.)[^)]*\)/gi;
// An address, with an opening bracket before it if there is one: matches
// "https://youtu.be/abc", "www.example.com/squat", "youtube.com/watch?v=x",
// "youtu.be/abc" and "(https://x.com)"; rejects "Push-Up", "3.5 kg", "e.g.",
// "up.Push/pull" and "node.js/docs". Without a scheme or "www." only the YouTube hosts
// count: a general host pattern deleted normal text. The exercise chat caps a reply at
// 2,000 characters before this runs, which bounds the cleanup patterns' worst case.
const ADDRESS =
  // Matches "youtu.be/abc", rejects "node.js/docs": https://regex101.com/?regex=%5C(%3F(%3F%3Ahttps%3F%3A%5C%2F%5C%2F%5CS%2B%7Cwww%5C.%5CS%2B%7C(%3F%3C!%5B%5Cw.-%5D)(%3F%3Ayoutube%5C.com%7Cyoutu%5C.be)%5Cb%5CS*)&flags=gi
  /\(?(?:https?:\/\/\S+|www\.\S+|(?<![\w.-])(?:youtube\.com|youtu\.be)\b\S*)/gi;
// Punctuation that ends a sentence or closes a bracket after an address: matches ")."
// at the end of "x.com/a)."; rejects the "a" before it.
// https://regex101.com/?regex=%5B.%2C%3B%3A!%3F)%5D*%24
const TRAILING_MARKS = /[.,;:!?)]*$/;
// Where an address was taken out. A NUL never appears in a model's text.
const REMOVED = "\u0000";
// A removed address before punctuation or the end: matches " \u0000" in "at \u0000.";
// rejects a removed address followed by a word. https://regex101.com/?regex=%5B%20%5Ct%5D*%5Cu0000%5B%20%5Ct%5D*(%3F%3D%5B.%2C%3B%3A!%3F%5D%7C%24)&flags=gm
const REMOVED_BEFORE_MARK = /[ \t]*\u0000[ \t]*(?=[.,;:!?]|$)/gm;
// Any other removed address with the spaces around it: matches " \u0000 " in
// "or \u0000 for"; rejects plain spaces. https://regex101.com/?regex=%5B%20%5Ct%5D*%5Cu0000%5B%20%5Ct%5D*&flags=g
const REMOVED_WITH_SPACES = /[ \t]*\u0000[ \t]*/g;

// One address out: the sentence's punctuation after it stays, and a bracket opened just
// before it closes with it.
function dropAddress(match: string): string {
  const marks = TRAILING_MARKS.exec(match)?.[0] ?? "";
  const kept = match.startsWith("(") ? marks.replace(")", "") : marks;
  return `${REMOVED}${kept}`;
}

// Takes every web address out of a model's reply (the exercise chat, D55); the text of a
// Markdown link stays, its address goes. Spacing changes only where an address was.
export function removeWebAddresses(text: string): string {
  return text
    .replace(MARKDOWN_LINK, "$1")
    .replace(ADDRESS, dropAddress)
    .replace(REMOVED_BEFORE_MARK, "")
    .replace(REMOVED_WITH_SPACES, " ");
}
