import type { Exercise } from "./types";

const KG_PER_LB = 0.45359237;

export const toKg = (weight: number, type: string) => (type === "lb" ? weight * KG_PER_LB : weight);
export const fromKg = (kg: number, type: string) => (type === "lb" ? kg / KG_PER_LB : kg);

/** Stored as "machine": a bare number on a stack. It can't be compared with kilos or pounds. */
export const isUnitless = (ex: Pick<Exercise, "weight" | "weightType">) => ex.weightType === "machine" && ex.weight !== 0;
