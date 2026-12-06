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
// A bare address: matches "https://youtu.be/abc" and "www.example.com/squat";
// rejects "Push-Up" and "3.5 kg". https://regex101.com/?regex=(%3F%3Ahttps%3F%3A%5C%2F%5C%2F%7Cwww%5C.)%5CS%2B&flags=gi
const BARE_ADDRESS = /(?:https?:\/\/|www\.)\S+/gi;
// Two or more spaces or tabs left where an address was: matches "or  for"; rejects a
// single space and line breaks. https://regex101.com/?regex=%5B%20%5Ct%5D%7B2%2C%7D&flags=g
const EXTRA_SPACES = /[ \t]{2,}/g;
// A space left before punctuation: matches "at ." in "More at ."; rejects "at now.".
// https://regex101.com/?regex=%5B%20%5Ct%5D%2B(%5B.%2C%3B%3A!%3F%5D)&flags=g
const SPACE_BEFORE_MARK = /[ \t]+([.,;:!?])/g;

// Takes every web address out of a model's reply (the exercise chat, D55); the text of a
// Markdown link stays, its address goes.
export function removeWebAddresses(text: string): string {
  return text
    .replace(MARKDOWN_LINK, "$1")
    .replace(BARE_ADDRESS, "")
    .replace(EXTRA_SPACES, " ")
    .replace(SPACE_BEFORE_MARK, "$1")
    .trim();
}
