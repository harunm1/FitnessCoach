// Coach personas (#80, D57): the user picks how the coach's replies are worded. A persona
// changes one sentence of the chat prompt and nothing else: the plan, the verifier, the
// safety screen and every rule in the prompt are the same for all of them.

export const PERSONAS = [
  "TECHNICAL",
  "SUPPORTIVE",
  "DIRECT",
  "STRICT",
] as const;
export type Persona = (typeof PERSONAS)[number];

// Calm and technical is the default; the strict style is opt-in only (#80, and the
// literature note docs/papers/2026-coach-personas-synthesis.md: a harsh default reads as
// stressful, and controlling instruction undermines sticking with training).
export const DEFAULT_PERSONA: Persona = "TECHNICAL";

// The choice lives in a cookie on the device, so it needs no database column (D57).
export const PERSONA_COOKIE = "fc.persona";

// The names he planned for the styles (6 Dec 15:28); the internal values stay as they are.
export const PERSONA_LABELS: Record<Persona, string> = {
  TECHNICAL: "Technical coach (default): calm and precise",
  SUPPORTIVE: "Supportive coach: empathetic and encouraging",
  DIRECT: "Direct coach: brief, no padding",
  STRICT: "Drill sergeant (opt-in): firm and demanding, never insulting",
};

// One style sentence per persona, each saying it is wording only so the model does not
// relax a safety line. No sentence names pain, diet or load, so the existing rules stay in
// charge of those.
const STYLE: Record<Exclude<Persona, "TECHNICAL">, string> = {
  SUPPORTIVE:
    "Style, wording only: be warm and encouraging, name what the user is doing well, and keep every safety rule above unchanged.",
  DIRECT:
    "Style, wording only: be brief and direct, lead with the answer and skip small talk, and keep every safety rule above unchanged.",
  STRICT:
    "Style, wording only: be firm and demanding like a strict coach who expects effort, but never insult, shame or mock the user, never urge them to train through pain, and keep every safety rule above unchanged.",
};

export function parsePersona(value: unknown): Persona {
  return PERSONAS.find((persona) => persona === value) ?? DEFAULT_PERSONA;
}

// Lines to add to the system prompt: none for the default, so its prompt (and the cached
// demo replies keyed on it) does not change.
export function personaPromptLines(persona: Persona): string[] {
  return persona === "TECHNICAL" ? [] : [STYLE[persona]];
}
