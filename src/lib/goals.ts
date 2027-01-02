import type { Goal } from "./api";
import { formatSeconds, formatWeight, plural } from "./format";
import type { Workout } from "./types";
import { fromKg, isUnitless, toKg } from "./units";

export interface GoalProgress {
  /** 0 to 1. */
  share: number;
  reached: boolean;
  text: string;
}

const amountText = (goal: Goal, amount: number) => (goal.seconds ? formatSeconds(amount) : plural(amount, "rep"));

/** "100 kg for 1 rep", or "10 reps, Bodyweight". */
export const describeGoal = (goal: Goal) => {
  const amount = amountText(goal, goal.seconds ?? goal.reps ?? 0);
  return goal.weight ? `${formatWeight(goal.weight, goal.weightType)} for ${amount}` : `${amount}, ${formatWeight(0)}`;
};

/**
 * A weight goal only counts sets with enough reps, so 90 kg for 1 says nothing
 * about 80 kg for 5. Without a weight, any unassisted set counts.
 */
export const goalProgress = (goal: Goal, workouts: Workout[]): GoalProgress => {
  const amount = goal.seconds ?? goal.reps ?? 0;
  const target = goal.weight ? toKg(goal.weight, goal.weightType) : amount;
  let best = 0;
  for (const ex of workouts.flatMap((w) => w.exercises)) {
    if (ex.exercise !== goal.exercise || ex.weight < 0) continue;
    const done = goal.seconds ? (ex.seconds ?? 0) : ex.reps;
    if (!goal.weight) best = Math.max(best, done);
    else if (ex.weight > 0 && done >= amount && isUnitless(ex) === (goal.weightType === "machine"))
      best = Math.max(best, toKg(ex.weight, ex.weightType));
  }
  const reached = best >= target - 0.01; // pounds don't convert to round kilos
  const bestText = goal.weight
    ? formatWeight(fromKg(best, goal.weightType), goal.weightType)
    : amountText(goal, best);
  return {
    share: Math.min(1, best / target),
    reached,
    text: reached ? "Reached" : best ? `Best so far: ${bestText}` : goal.weight ? `No set of ${amountText(goal, amount)} yet` : "Not started yet",
  };
};
