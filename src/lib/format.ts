import { kindOf } from "../data/exercises";
import type { Exercise } from "./types";

const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

/** Today in the user's own timezone (toISOString would give the UTC day). */
export const todayISO = () => toISO(new Date());

export const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Reads YYYY-MM-DD as a local calendar day. */
export const parseDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};

export const daysAgo = (iso: string) =>
  Math.round((parseDay(todayISO()).getTime() - parseDay(iso).getTime()) / DAY_MS);

export const formatDay = (iso: string) => {
  if (!iso) return "No date";
  const date = parseDay(iso);
  const sameYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
};

export const relativeDay = (iso: string) => {
  if (!iso) return "No date";
  const days = daysAgo(iso);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days > 1 && days < 7) return `${days} days ago`;
  return formatDay(iso);
};

export const formatMonth = (iso: string) =>
  iso ? parseDay(iso).toLocaleDateString("en-IN", { month: "long", year: "numeric" }) : "No date";

export const formatTime = (input: string | number) =>
  new Date(input).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export const formatDuration = (seconds: number) => {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return "under 1 min";
  if (minutes < 60) return `${minutes} min`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : `${minutes / 60} h`;
};

export const formatClock = (seconds: number) => `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;

const trim = (n: number) => String(Math.round(n * 100) / 100);

export const formatWeight = (signed: number, type = "kg") => {
  if (signed === 0) return "Bodyweight";
  return `${trim(Math.abs(signed))}${type === "machine" ? "" : ` ${type}`}${signed < 0 ? " assisted" : ""}`;
};

export const formatSeconds = (seconds: number) =>
  seconds < 120 ? `${Math.round(seconds)} s` : seconds % 60 ? `${formatClock(Math.round(seconds))} min` : `${seconds / 60} min`;

export const formatKm = (km: number) => `${trim(km)} km`;

/** "3 × 8, 60 kg", "3 × 45 s, Bodyweight" or "25 min, 4.2 km". */
export const describe = (ex: Exercise) => {
  const kind = kindOf(ex.exercise, ex.muscleGroup, !!ex.seconds);
  if (kind === "cardio") return [formatSeconds(ex.seconds ?? 0), ...(ex.distanceKm ? [formatKm(ex.distanceKm)] : [])].join(", ");
  const work = kind === "hold" && ex.seconds ? formatSeconds(ex.seconds) : ex.reps;
  return `${ex.sets} × ${work}, ${formatWeight(ex.weight, ex.weightType)}`;
};

export const formatVolume = (signed: number) => {
  const abs = Math.abs(signed);
  return abs < 10_000 ? Math.round(abs).toLocaleString("en-IN") : `${trim(Math.round(abs / 100) / 10)}k`;
};

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
