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
    records: records.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    stuck: stuck.sort((a, b) => b.sessions - a.sessions).slice(0, 3),
  };
};

/** Epley's formula, in kg. Only worth quoting for sets of 12 or fewer with a real weight. */
export const oneRepMax = (ex: Exercise) =>
  ex.weight > 0 && !isUnitless(ex) && ex.reps >= 1 && ex.reps <= 12 && !ex.seconds && !(ex.exercise in BODYWEIGHT)
    ? ex.reps === 1
      ? toKg(ex.weight, ex.weightType)
      : toKg(ex.weight, ex.weightType) * (1 + ex.reps / 30)
    : null;
