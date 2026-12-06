// The plate and warm-up calculator in the user's unit (#95, D53). D28's functions add in
// hundredths of whatever unit they are given, so pounds run through them with a pound bar
// and pound plates: every plate named is one a pound gym has. Results keep D28's field
// names (loadedKg, shortByKg, kg), but the numbers are in the unit asked for.
import type { WeightUnit } from "@/lib/units/convert";
import { typedNumber } from "@/lib/units/input";
import {
  DEFAULT_BAR_KG,
  DEFAULT_PLATES_KG,
  platesPerSide,
  warmupSets,
  type PlateResult,
  type WarmupSet,
} from "./plates";

export type PlateSetup = { bar: number; plates: number[] };

// The usual North American gym bar (a convention; a 20 kg bar is 44.09 lb) and the pound
// plates of a standard set: Rogue Machined Olympic Plates gear specs, increments 2.5, 5, 10,
// 25, 35 and 45 lb (read 6 Dec 2026).
const LB_BAR = 45;
const LB_PLATES = [45, 35, 25, 10, 5, 2.5];

export const PLATE_SETUPS: Record<WeightUnit, PlateSetup> = {
  LB: { bar: LB_BAR, plates: LB_PLATES },
  KG: { bar: DEFAULT_BAR_KG, plates: DEFAULT_PLATES_KG },
};

const optionsFor = (unit: WeightUnit) => ({
  barKg: PLATE_SETUPS[unit].bar,
  plateKgs: PLATE_SETUPS[unit].plates,
});

// The helper is for barbell lifts only: library equipment "barbell" (EZ bar, trap bar and
// Smith machine are other equipment, D53).
export const isBarbellLift = (equipment: string | null): boolean =>
  equipment?.trim().toLowerCase() === "barbell";

export const plateLoadFor = (weight: number, unit: WeightUnit): PlateResult =>
  platesPerSide(weight, optionsFor(unit));

export const warmupFor = (weight: number, unit: WeightUnit): WarmupSet[] =>
  warmupSets(weight, optionsFor(unit));

// The weight box's text as a number, or null when it holds no plain number (D30's form rule).
export const parseBoxWeight = (text: string): number | null =>
  typedNumber(text);
