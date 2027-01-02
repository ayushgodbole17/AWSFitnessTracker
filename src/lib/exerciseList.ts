import { EXERCISES_BY_GROUP, kindOf, MUSCLE_GROUPS, type MuscleGroup } from "../data/exercises";

export interface ListedExercise {
  name: string;
  group: MuscleGroup;
  /** Counted in seconds instead of reps. */
  timed: boolean;
  /** Workouts it appears in. */
  count: number;
}

/**
 * Every exercise to choose from, most often logged first. Anything in the
 * history that isn't built in is one this person added, so there is no separate
 * list of those to store or keep in sync.
 */
export const listExercises = (workouts: { exercise: string; muscleGroup: string; timed: boolean }[][]) => {
  const all = new Map<string, ListedExercise>();
  for (const group of MUSCLE_GROUPS)
    for (const name of EXERCISES_BY_GROUP[group])
      all.set(name, { name, group, timed: kindOf(name, group) === "hold", count: 0 });
  for (const exercises of workouts) {
    const seen = new Set<string>();
    for (const ex of exercises) {
      if (seen.has(ex.exercise)) continue;
      seen.add(ex.exercise);
      const known = all.get(ex.exercise);
      const group = MUSCLE_GROUPS.find((g) => g === ex.muscleGroup);
      if (known) known.count++;
      else if (group) all.set(ex.exercise, { name: ex.exercise, group, timed: ex.timed, count: 1 });
    }
  }
  return [...all.values()].sort((a, b) => b.count - a.count); // ties keep the built-in order
};
