// @vitest-environment jsdom
// Explore by muscle readability (#228, his report of 5 Dec): panel text at the app's
// body size, labels at the 14 px floor (D42), and every text colour pair at least
// WCAG AA 4.5:1 on the card in the light and the dark theme.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BodyMapExercise } from "@/lib/body-map/muscles";
import { blend, contrastRatio } from "@/lib/a11y/contrast";

vi.mock("@/components/ExerciseCoachChat", () => ({
  default: () => <div data-testid="coach-chat" />,
}));
import BodyMap from "./BodyMap";

// The card (bg-white maps to --raised in app-theme.module.css) and the text colour,
// per theme, from globals.css and app-theme.module.css.
const THEMES = [
  { name: "light", card: "#ffffff", foreground: "#19211d" },
  { name: "dark", card: "#171717", foreground: "#ededed" },
] as const;
const AA_NORMAL_TEXT = 4.5;
const PERCENT = 100;
const RATIO_PLACES = 2;

// On these pages text-sm is 1 rem (the body size) and text-xs is 14 px (the label floor).
// Smallest to largest; the rank is the position in this list.
const SIZES_IN_ORDER = [
  "text-xs",
  "text-sm",
  "text-base",
  "text-lg",
  "text-xl",
];
const SIZE_RANK: Record<string, number> = Object.fromEntries(
  SIZES_IN_ORDER.map((size, index) => [size, index + 1]),
);
const LABEL_RANK = SIZE_RANK["text-xs"];
const BODY_RANK = SIZE_RANK["text-sm"];

const exercises: BodyMapExercise[] = [
  {
    id: "bench",
    name: "Bench Press",
    primaryMuscles: ["chest"],
    secondaryMuscles: ["triceps"],
    equipment: "barbell",
    instructions: ["Lower the bar to your chest.", "Press it back up."],
  },
];

let section: HTMLElement;

beforeEach(() => {
  const { container } = render(<BodyMap exercises={exercises} />);
  // Opens the coach panel and the first exercise's saved instructions.
  fireEvent.click(screen.getByRole("button", { name: "Chest" }));
  section = container.querySelector("section")!;
});

afterEach(cleanup);

// Splits a class list on whitespace. Matches the gap in "a  b"; rejects "a-b"
// (https://regex101.com/?regex=%5Cs%2B).
const WHITESPACE = /\s+/;
const classesOf = (element: Element) =>
  (element.getAttribute("class") ?? "").split(WHITESPACE);

// Any font-size class: a named size or an arbitrary one. Matches "text-xs" and
// "text-[10px]"; rejects "text-foreground/60" and "text-left"
// (https://regex101.com/?regex=%5Etext-(xs%7Csm%7Cbase%7Clg%7Cxl%7C%5C%5B%5Cd%2Bpx%5C%5D)%24).
const SIZE_CLASS = /^text-(xs|sm|base|lg|xl|\[\d+px\])$/;

function sized(): { element: Element; size: string }[] {
  return [...section.querySelectorAll("*")].flatMap((element) => {
    const size = classesOf(element).find((name) => SIZE_CLASS.test(name));
    return size ? [{ element, size }] : [];
  });
}

describe("Explore by muscle text size (#228)", () => {
  it("draws no text below the 14 px label floor", () => {
    const tooSmall = sized().filter(({ size }) => !(size in SIZE_RANK));
    expect(tooSmall.map(({ size }) => size)).toEqual([]);
  });

  it("sets the muscle buttons, coach panel and saved instructions at the body size", () => {
    const small = sized().filter(
      ({ element, size }) =>
        !element.hasAttribute("data-projector-decorative") &&
        (SIZE_RANK[size] ?? 0) < BODY_RANK,
    );
    expect(small.map(({ element }) => element.textContent)).toEqual([]);
  });

  it("keeps the small capital labels at the label floor or above", () => {
    const labels = section.querySelectorAll("[data-projector-decorative]");
    expect(labels.length).toBeGreaterThan(0);
    labels.forEach((label) => {
      const size = classesOf(label).find((name) => SIZE_CLASS.test(name));
      expect(SIZE_RANK[size ?? ""] ?? 0).toBeGreaterThanOrEqual(LABEL_RANK);
    });
  });
});

// A text colour class at an opacity. Matches "text-foreground/60" (captures 60);
// rejects "text-foreground" and "text-sm"
// (https://regex101.com/?regex=%5Etext-foreground%5C%2F(%5Cd%2B)%24).
const FADED = /^text-foreground\/(\d+)$/;
// A fixed text colour. Matches "text-[#245c43]"; rejects "text-[var(--x)]"
// (https://regex101.com/?regex=%5Etext-%5C%5B(%23%5B0-9a-f%5D%7B6%7D)%5C%5D%24&flags=i).
const FIXED_TEXT = /^text-\[(#[0-9a-f]{6})\]$/i;
// A fixed background. Matches "bg-[#a84025]"; rejects "bg-white"
// (https://regex101.com/?regex=%5Ebg-%5C%5B(%23%5B0-9a-f%5D%7B6%7D)%5C%5D%24&flags=i).
const FIXED_BG = /^bg-\[(#[0-9a-f]{6})\]$/i;

// Faded text colours in `root` that fall under 4.5:1 on the card, as "class ratio".
function fadedFailures(
  root: HTMLElement,
  theme: (typeof THEMES)[number],
): string[] {
  return [...root.querySelectorAll("*")].flatMap((element) =>
    classesOf(element).flatMap((name) => {
      const match = FADED.exec(name);
      if (!match) return [];
      const colour = blend(
        theme.foreground,
        Number(match[1]) / PERCENT,
        theme.card,
      );
      const ratio = contrastRatio(colour, theme.card);
      return ratio < AA_NORMAL_TEXT
        ? [`${name} ${ratio.toFixed(RATIO_PLACES)}`]
        : [];
    }),
  );
}

describe.each(THEMES)(
  "Explore by muscle contrast, $name theme (#228)",
  (theme) => {
    // Before a muscle is picked the panel shows its empty-state sentence instead.
    it("keeps the empty panel's text at 4.5:1 or more", () => {
      cleanup();
      const { container } = render(<BodyMap exercises={exercises} />);
      expect(fadedFailures(container, theme)).toEqual([]);
    });

    // A muscle with no library exercise shows the "No matching exercises" note.
    it("keeps the no-match note at 4.5:1 or more", () => {
      const other = screen
        .getAllByRole("button", { pressed: false })
        .find(
          (button) =>
            button.textContent !== "Chest" && button.textContent !== "back",
        );
      fireEvent.click(other!);
      expect(screen.getByText(/No matching exercises/)).toBeTruthy();
      expect(fadedFailures(section, theme)).toEqual([]);
    });

    it("keeps every faded text colour at 4.5:1 or more on the card", () => {
      const failing = [...section.querySelectorAll("*")].flatMap((element) =>
        classesOf(element).flatMap((name) => {
          const match = FADED.exec(name);
          if (!match) return [];
          const colour = blend(
            theme.foreground,
            Number(match[1]) / PERCENT,
            theme.card,
          );
          const ratio = contrastRatio(colour, theme.card);
          return ratio < AA_NORMAL_TEXT
            ? [`${name} ${ratio.toFixed(RATIO_PLACES)}`]
            : [];
        }),
      );
      expect(failing).toEqual([]);
    });

    it("uses no fixed text colour that fails on the card", () => {
      const failing = [...section.querySelectorAll("*")].flatMap((element) =>
        classesOf(element).flatMap((name) => {
          const match = FIXED_TEXT.exec(name);
          if (!match) return [];
          const ratio = contrastRatio(match[1], theme.card);
          return ratio < AA_NORMAL_TEXT
            ? [`${name} ${ratio.toFixed(RATIO_PLACES)}`]
            : [];
        }),
      );
      expect(failing).toEqual([]);
    });

    it("gives the chosen muscle's white label 4.5:1 on its fill", () => {
      const chosen = screen.getByRole("button", { name: "Chest" });
      const fill = classesOf(chosen)
        .map((name) => FIXED_BG.exec(name)?.[1])
        .find(Boolean);
      expect(fill).toBeDefined();
      expect(contrastRatio("#ffffff", fill!)).toBeGreaterThanOrEqual(
        AA_NORMAL_TEXT,
      );
    });
  },
);
