import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { MUSCLE_GROUPS } from "../data/exercises";
import { deleteGoal, getGoals, saveGoal, type Goal } from "../lib/api";
import { useEmail } from "../lib/auth";
import { newID } from "../lib/draft";
import { describeGoal, goalProgress } from "../lib/goals";
import { groupColor } from "../lib/groups";
import type { Workout } from "../lib/types";
import { ExercisePicker, pickerHistory, type Picked } from "./ExercisePicker";
import { Button, Choice, Dialog, Field, GroupDot } from "./ui";

const LIFT_GROUPS = MUSCLE_GROUPS.filter((g) => g !== "Cardio");

const AddGoal = ({ workouts, onSaved, onClose }: { workouts: Workout[]; onSaved: () => void; onClose: () => void }) => {
  const [exercise, setExercise] = useState<Picked | null>(null);
  const [picking, setPicking] = useState(false);
  const [weight, setWeight] = useState("");
  const [weightType, setWeightType] = useState("kg");
  const [amount, setAmount] = useState("");
  const [id] = useState(newID); // the same on a retry, so it can't be saved twice
  const history = useMemo(() => pickerHistory(workouts), [workouts]);
  const save = useMutation({
    mutationFn: saveGoal,
    onSuccess: () => {
      toast.success("Goal added");
      onSaved();
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!exercise) return setPicking(true);
    save.mutate({
      id,
      exercise: exercise.name,
      muscleGroup: exercise.group,
      weight: Number(weight),
      weightType: Number(weight) ? weightType : "kg",
      [exercise.timed ? "seconds" : "reps"]: Number(amount),
    });
  };
  const number = (value: string, set: (value: string) => void, min: number) => (
    <input
      className="field"
      type="number"
      inputMode={min ? "numeric" : "decimal"}
      step={min ? 1 : "any"}
      min={min}
      required
      value={value}
      onChange={(e) => set(e.target.value)}
    />
  );
  return (
    <Dialog title="Add a goal" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 p-5">
        <h2 className="text-xl font-bold">Add a goal</h2>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-dust">Exercise</span>
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="field flex items-center justify-between gap-3 text-left"
          >
            <span className={`flex items-center gap-2.5 ${exercise ? "font-semibold" : "text-dust"}`}>
              {exercise && <GroupDot group={exercise.group} />}
              {exercise?.name ?? "Choose an exercise"}
            </span>
            <ChevronDown size={18} className="shrink-0 text-dust" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Weight" hint="0 for bodyweight">{number(weight, setWeight, 0)}</Field>
          <Field label={exercise?.timed ? "Seconds" : "Reps in one set"}>{number(amount, setAmount, 1)}</Field>
        </div>
        {Number(weight) > 0 && (
          <Choice
            label="Unit on the weight or machine"
            value={weightType}
            onChange={setWeightType}
            options={[
              { value: "kg", label: "kg" },
              { value: "lb", label: "lb" },
              { value: "machine", label: "No unit" },
            ]}
          />
        )}
        {save.error && <p role="alert" className="text-bad">Not saved. {save.error.message}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Add goal"}</Button>
        </div>
      </form>
      {picking && (
        <ExercisePicker
          initialGroup=""
          groups={LIFT_GROUPS}
          history={history}
          onPick={(picked) => {
            setExercise(picked);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </Dialog>
  );
};

const GoalRow = ({ goal, workouts, onRemove }: { goal: Goal; workouts: Workout[]; onRemove: () => void }) => {
  const progress = useMemo(() => goalProgress(goal, workouts), [goal, workouts]);
  return (
    <li className="flex items-center gap-2 border-b border-raised py-2">
      <div className="min-w-0 flex-1">
        <p className="font-semibold break-words">{goal.exercise}</p>
        <p className="text-sm text-dust">
          {describeGoal(goal)}.{" "}
          <span className={progress.reached ? "font-semibold text-good" : ""}>{progress.text}</span>
        </p>
        <div aria-hidden className="mt-1.5 h-2.5 rounded bg-mat">
          <div
            className="h-full rounded"
            style={{ width: `${progress.share * 100}%`, background: groupColor(goal.muscleGroup) }}
          />
        </div>
      </div>
      <Button variant="ghost" className="w-11 px-0" aria-label={`Remove goal: ${goal.exercise}`} onClick={onRemove}>
        <Trash2 size={17} />
      </Button>
    </li>
  );
};

export const Goals = ({ workouts }: { workouts: Workout[] }) => {
  const client = useQueryClient();
  const queryKey = ["goals", useEmail()];
  const { data: goals, error } = useQuery({ queryKey, queryFn: getGoals });
  const [adding, setAdding] = useState(false);
  const refresh = () => client.invalidateQueries({ queryKey });
  const undo = useMutation({
    mutationFn: saveGoal,
    onSuccess: refresh,
    onError: (e) => toast.error(`Goal not restored. ${e.message}`),
  });
  const remove = useMutation({
    mutationFn: (goal: Goal) => deleteGoal(goal.id),
    onSuccess: (_, goal) => {
      toast("Goal removed", { action: { label: "Undo", onClick: () => undo.mutate(goal) } });
      return refresh();
    },
    onError: (e) => toast.error(`Goal not removed. ${e.message}`),
  });
  return (
    <section className="mt-10 md:max-w-md">
      <h2 className="text-xl font-bold">Goals</h2>
      {goals?.length ? (
        <ul className="mt-1">
          {goals.map((goal) => (
            <GoalRow key={goal.id} goal={goal} workouts={workouts} onRemove={() => remove.mutate(goal)} />
          ))}
        </ul>
      ) : error ? (
        <p role="alert" className="mt-1 text-bad">Couldn't load your goals. {error.message}</p>
      ) : (
        goals && <p className="mt-1 text-dust">Aim for a weight or a number of reps, and watch the bar fill up.</p>
      )}
      <Button className="mt-3" onClick={() => setAdding(true)}>
        <Plus size={18} /> Add a goal
      </Button>
      {adding && <AddGoal workouts={workouts} onSaved={refresh} onClose={() => setAdding(false)} />}
    </section>
  );
};
