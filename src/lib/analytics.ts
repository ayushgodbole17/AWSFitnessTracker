import { BODYWEIGHT, kindOf, type Kind } from "../data/exercises";
import { daysAgo } from "./format";
import { oneRepMax } from "./insights";
import type { Workout } from "./types";
import { isUnitless, toKg } from "./units";

// Weights here are in kg, or a bare number for machines with no unit, which are
// kept apart. They are signed: negative = assisted, and less negative = stronger, so
// "max" and "went up" mean the same thing on both sides of zero.

export interface Session {
  date: string;
  volume: number;
  sets: number;
  maxWeight: number;
  /** Heaviest weight moved with body weight included, when that's known. */
  maxLoad: number | null;
  /** Longest hold, or total cardio time. */
  seconds: number;
  distanceKm: number;
}

export interface ExerciseStats {
  name: string;
  kind: Kind;
  /** The unit to show: the one used most recently. */
  weightType: string;
  unitless: boolean;
  /** Oldest first. */
  sessions: Session[];
  best: Session;
  latest: Session;
  weightTrend: number | null;
  volumeTrend: number | null;
  /** Estimated from the best set, in kg. */
  oneRepMax: number | null;
}

export interface GroupStats {
  name: string;
  exercises: ExerciseStats[];
  /** Oldest first. */
  /** Sets done, or minutes for cardio. Weights from different machines can't be added up. */
  sessions: { date: string; amount: number }[];
  total: number;
  topExercise: string;
  trend: number | null;
}

export const percentChange = (current: number, previous: number) => {
  if (previous === 0) return current === 0 ? 0 : current > 0 ? 100 : -100;
  return ((current - previous) / Math.abs(previous)) * 100;
};

const trendOf = (values: number[]) =>
  values.length > 1 ? percentChange(values.at(-1)!, values.at(-2)!) : null;

export const topLine = (workouts: Workout[]) => {
  const dated = workouts.filter((w) => w.workoutDate);
  const durations = workouts.flatMap((w) => (w.durationSeconds ? [w.durationSeconds] : []));
  return {
    total: workouts.length,
    daysTrained: new Set(dated.map((w) => w.workoutDate)).size,
    last7Days: dated.filter((w) => {
      const d = daysAgo(w.workoutDate);
      return d >= 0 && d < 7;
    }).length,
    avgSeconds: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
  };
};

/** Body weight on a day: the last one logged by then, or else the first one after. */
export const bodyWeightOn = (weights: { date: string; kg: number }[], date: string) =>
  (weights.filter((w) => w.date <= date).at(-1) ?? weights[0])?.kg ?? null;

/** `weights` must be oldest first. Volume is sets × reps × weight moved, or minutes for cardio. */
export const analyze = (workouts: Workout[], weights: { date: string; kg: number }[] = []): Map<string, GroupStats> => {
  const groups = new Map<
    string,
    { sessions: GroupStats["sessions"]; exercises: Map<string, { name: string; unitless: boolean; weightType: string; sessions: Session[]; oneRepMax: number | null }> }
  >();

  const oldestFirst = workouts
    .filter((w) => w.workoutDate)
    .sort((a, b) => a.workoutDate.localeCompare(b.workoutDate));

  for (const workout of oldestFirst) {
    const date = workout.workoutDate;
    const bodyWeight = bodyWeightOn(weights, date);
    const groupSession = new Map<string, { date: string; amount: number }>();
    const exerciseSession = new Map<string, Session>();

    for (const ex of workout.exercises) {
      let group = groups.get(ex.muscleGroup);
      if (!group) groups.set(ex.muscleGroup, (group = { sessions: [], exercises: new Map() }));
      const kind = kindOf(ex.exercise, ex.muscleGroup, !!ex.seconds);
      const share = BODYWEIGHT[ex.exercise];
      const unitless = isUnitless(ex);
      const weight = toKg(ex.weight, ex.weightType);
      const load = share && bodyWeight && !unitless ? Math.max(0, bodyWeight * share + weight) : null;
      const seconds = ex.seconds ?? 0;
      // Help from a machine is never negative work.
      const volume = kind === "cardio" ? seconds / 60 : ex.sets * ex.reps * (load ?? Math.max(0, weight));

      let gs = groupSession.get(ex.muscleGroup);
      if (!gs) {
        groupSession.set(ex.muscleGroup, (gs = { date, amount: 0 }));
        group.sessions.push(gs);
      }
      gs.amount += kind === "cardio" ? volume : ex.sets;

      const id = `${ex.exercise}\n${unitless}`;
      let record = group.exercises.get(id);
      if (!record) group.exercises.set(id, (record = { name: ex.exercise, unitless, weightType: ex.weightType, sessions: [], oneRepMax: null }));
      record.weightType = ex.weightType;
      const estimate = oneRepMax(ex);
      if (estimate !== null) record.oneRepMax = Math.max(record.oneRepMax ?? 0, estimate);

      const key = `${ex.muscleGroup}\n${id}`;
      let es = exerciseSession.get(key);
      if (!es) {
        exerciseSession.set(key, (es = { date, volume: 0, sets: 0, maxWeight: -Infinity, maxLoad: null, seconds: 0, distanceKm: 0 }));
        record.sessions.push(es);
      }
      es.volume += volume;
      es.sets += ex.sets;
      es.maxWeight = Math.max(es.maxWeight, weight);
      if (load !== null) es.maxLoad = Math.max(es.maxLoad ?? 0, load);
      es.seconds = kind === "cardio" ? es.seconds + seconds : Math.max(es.seconds, seconds);
      es.distanceKm += ex.distanceKm ?? 0;
    }
  }

  const result = new Map<string, GroupStats>();
  for (const [name, group] of groups) {
    const exercises = [...group.exercises.values()].map(({ name: exercise, unitless, weightType, sessions, oneRepMax }) => {
      const kind = kindOf(exercise, name, sessions.some((s) => s.seconds > 0));
      const score = (s: Session) => (kind === "lift" ? s.maxWeight : s.seconds);
      return {
        name: exercise,
        kind,
        weightType,
        unitless,
        sessions,
        best: sessions.reduce((best, s) => (score(s) > score(best) ? s : best)),
        latest: sessions.at(-1)!,
        weightTrend: trendOf(sessions.map((s) => s.maxLoad ?? score(s))),
        volumeTrend: trendOf(sessions.map((s) => s.volume)),
        oneRepMax,
      };
    });
    const amountOf = (e: ExerciseStats) => e.sessions.reduce((sum, s) => sum + (e.kind === "cardio" ? s.volume : s.sets), 0);
    result.set(name, {
      name,
      // Most recently trained first: that's what people come to check.
      exercises: exercises.sort(
        (a, b) => b.latest.date.localeCompare(a.latest.date) || a.name.localeCompare(b.name),
      ),
      sessions: group.sessions,
      total: group.sessions.reduce((sum, s) => sum + s.amount, 0),
      topExercise: exercises.reduce((top, e) => (amountOf(e) > amountOf(top) ? e : top)).name,
      trend: trendOf(group.sessions.map((s) => s.amount)),
    });
  }
  return result;
};
