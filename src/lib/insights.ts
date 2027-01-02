import { BODYWEIGHT, kindOf, MUSCLE_GROUPS } from "../data/exercises";
import { parseDay, todayISO } from "./format";
import { mondayOf, shiftWeek } from "./streaks";
import type { Exercise, Workout } from "./types";
import { isUnitless, toKg } from "./units";

const DAY_MS = 86_400_000;
const USUAL_WEEKS = 4;
const STUCK_SESSIONS = 6;
const STILL_DOING_DAYS = 42;

export interface MuscleWeek {
  group: string;
  sets: number;
  /** Average of the four weeks before this one. */
  usual: number;
}

export const setsThisWeek = (workouts: Workout[]): MuscleWeek[] => {
  const thisWeek = mondayOf(todayISO());
  const since = shiftWeek(thisWeek, -USUAL_WEEKS);
  const totals = new Map<string, MuscleWeek>();
  for (const group of MUSCLE_GROUPS) if (group !== "Cardio") totals.set(group, { group, sets: 0, usual: 0 });
  for (const w of workouts) {
    if (!w.workoutDate || w.workoutDate < since) continue;
    for (const ex of w.exercises) {
      const row = totals.get(ex.muscleGroup);
      if (!row) continue;
      if (w.workoutDate >= thisWeek) row.sets += ex.sets;
      else row.usual += ex.sets / USUAL_WEEKS;
    }
  }
  return [...totals.values()];
};

/** More weight wins; at the same weight, more reps (or a longer hold). The group leaderboard scores it the same way. */
const beats = (a: Exercise, b: Exercise) => {
  const [x, y] = [toKg(a.weight, a.weightType), toKg(b.weight, b.weightType)];
  return x > y || (x === y && (a.seconds ?? a.reps) > (b.seconds ?? b.reps));
};

export interface PersonalRecord {
  date: string;
  lift: Exercise;
}

export interface StuckLift {
  best: Exercise;
  /** Training days since the last record. */
  sessions: number;
}

/** Walks the history once, oldest first, keeping the best set of each exercise. */
export const recordsAndStuck = (workouts: Workout[]) => {
  const days = new Map<string, Map<string, Exercise>>();
  for (const w of workouts) {
    if (!w.workoutDate) continue;
    for (const ex of w.exercises) {
      if (kindOf(ex.exercise, ex.muscleGroup) === "cardio") continue;
      const key = `${ex.exercise}|${isUnitless(ex)}`;
      let byDay = days.get(key);
      if (!byDay) days.set(key, (byDay = new Map()));
      const best = byDay.get(w.workoutDate);
      if (!best || beats(ex, best)) byDay.set(w.workoutDate, ex);
    }
  }

  const latest = workouts.reduce((max, w) => (w.workoutDate > max ? w.workoutDate : max), "");
  const records: PersonalRecord[] = [];
  const stuck: StuckLift[] = [];
  for (const byDay of days.values()) {
    const sessions = [...byDay].sort(([a], [b]) => a.localeCompare(b));
    let best = sessions[0]![1];
    let since = 0;
    for (const [date, lift] of sessions.slice(1)) {
      if (beats(lift, best)) {
        best = lift;
        since = 0;
        records.push({ date, lift });
      } else since++;
    }
    const idleDays = (parseDay(latest).getTime() - parseDay(sessions.at(-1)![0]).getTime()) / DAY_MS;
    if (since >= STUCK_SESSIONS && idleDays <= STILL_DOING_DAYS) stuck.push({ best, sessions: since });
  }
  return {
    records: records.sort((a, b) => b.date.localeCompare(a.date)),
    stuck: stuck.sort((a, b) => b.sessions - a.sessions).slice(0, 3),
  };
};

export interface WeekRecap {
  monday: string;
  days: number;
  sets: number;
  cardioMinutes: number;
  /** One per exercise, and a first-ever session isn't a record. The group leaderboard counts them the same way. */
  records: Exercise[];
  groups: { group: string; sets: number }[];
}

export const recapOf = (workouts: Workout[], monday: string): WeekRecap => {
  const end = shiftWeek(monday, 1);
  const days = new Set<string>();
  const sets = new Map<string, number>();
  const before = new Map<string, Exercise>();
  const during = new Map<string, Exercise>();
  let cardioSeconds = 0;
  for (const w of workouts) {
    if (!w.workoutDate || w.workoutDate >= end) continue;
    const inWeek = w.workoutDate >= monday;
    if (inWeek) days.add(w.workoutDate);
    for (const ex of w.exercises) {
      if (kindOf(ex.exercise, ex.muscleGroup) === "cardio") {
        if (inWeek) cardioSeconds += ex.seconds ?? 0;
        continue;
      }
      if (inWeek) sets.set(ex.muscleGroup, (sets.get(ex.muscleGroup) ?? 0) + ex.sets);
      const bests = inWeek ? during : before;
      const key = `${ex.exercise}|${isUnitless(ex)}`;
      const best = bests.get(key);
      if (!best || beats(ex, best)) bests.set(key, ex);
    }
  }
  return {
    monday,
    days: days.size,
    sets: [...sets.values()].reduce((a, b) => a + b, 0),
    cardioMinutes: Math.round(cardioSeconds / 60),
    records: [...during].flatMap(([key, ex]) => (before.has(key) && beats(ex, before.get(key)!) ? [ex] : [])),
    groups: [...sets].map(([group, n]) => ({ group, sets: n })).sort((a, b) => b.sets - a.sets),
  };
};

/** Epley's formula, in kg. Only worth quoting for sets of 12 or fewer with a real weight. */
export const oneRepMax = (ex: Exercise) =>
  ex.weight > 0 && !isUnitless(ex) && ex.reps >= 1 && ex.reps <= 12 && !ex.seconds && !(ex.exercise in BODYWEIGHT)
    ? ex.reps === 1
      ? toKg(ex.weight, ex.weightType)
      : toKg(ex.weight, ex.weightType) * (1 + ex.reps / 30)
    : null;
