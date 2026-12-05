// WCAG 2.2 contrast ratio (https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio, read
// 5 Dec 2026) and the colour a text colour shows at an opacity over a background, as
// Tailwind's text-foreground/60 draws it (#228). Colours are "#rrggbb".

const CHANNEL_MAX = 255;
const HEX_BASE = 16;
const HEX_PAIR = 2;
const RED_AT = 1;
const GREEN_AT = 3;
const BLUE_AT = 5;
// sRGB to linear light, from the WCAG definition of relative luminance.
const SRGB_LINEAR_LIMIT = 0.04045;
const SRGB_LINEAR_DIVISOR = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_SCALE = 1.055;
const SRGB_GAMMA = 2.4;
const RED_WEIGHT = 0.2126;
const GREEN_WEIGHT = 0.7152;
const BLUE_WEIGHT = 0.0722;
// Added to both luminances so pure black does not divide by zero.
const FLARE = 0.05;

type Rgb = [number, number, number];

function channels(hex: string): Rgb {
  const at = (start: number) =>
    parseInt(hex.slice(start, start + HEX_PAIR), HEX_BASE);
  return [at(RED_AT), at(GREEN_AT), at(BLUE_AT)];
}

function toHex([red, green, blue]: Rgb): string {
  return `#${[red, green, blue]
    .map((value) => value.toString(HEX_BASE).padStart(HEX_PAIR, "0"))
    .join("")}`;
}

function linear(channel: number): number {
  const value = channel / CHANNEL_MAX;
  return value <= SRGB_LINEAR_LIMIT
    ? value / SRGB_LINEAR_DIVISOR
    : ((value + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA;
}

function luminance(hex: string): number {
  const [red, green, blue] = channels(hex).map(linear);
  return RED_WEIGHT * red + GREEN_WEIGHT * green + BLUE_WEIGHT * blue;
}

// From 1 (no contrast) to 21 (black on white); the order of the colours does not matter.
export function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [luminance(first), luminance(second)].sort(
    (a, b) => b - a,
  );
  return (lighter + FLARE) / (darker + FLARE);
}

// The colour seen when `colour` is drawn at `opacity` (0 to 1) over `background`.
export function blend(
  colour: string,
  opacity: number,
  background: string,
): string {
  const top = channels(colour);
  const under = channels(background);
  return toHex(
    top.map((value, index) =>
      Math.round(value * opacity + under[index] * (1 - opacity)),
    ) as Rgb,
  );
}
