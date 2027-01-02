import { Plus, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { kindOf, MUSCLE_GROUPS, type MuscleGroup } from "../data/exercises";
import { listExercises, type ListedExercise } from "../lib/exerciseList";
import { Button, Choice, Dialog, Field, GroupDot } from "./ui";

const USUAL = 8;

export type Picked = Pick<ListedExercise, "name" | "group" | "timed">;

const Groups = ({
  groups,
  value,
  onChange,
}: {
  groups: readonly MuscleGroup[];
  value: string;
  onChange: (group: MuscleGroup) => void;
}) => (
  <div role="group" aria-label="Muscle group" className="grid grid-cols-3 gap-2">
    {groups.map((g) => (
      <button
        key={g}
        type="button"
        aria-pressed={g === value}
        onClick={() => onChange(g)}
        className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold ${
          g === value ? "bg-chalk text-floor" : "bg-raised hover:bg-edge"
        }`}
      >
        <GroupDot group={g} />
        {g}
      </button>
    ))}
  </div>
);

const AddOwn = ({
  initialName,
  initialGroup,
  groups,
  exercises,
  onPick,
  onBack,
}: {
  initialName: string;
  initialGroup: string;
  groups: readonly MuscleGroup[];
  exercises: ListedExercise[];
  onPick: (exercise: Picked) => void;
  onBack: () => void;
}) => {
  const [name, setName] = useState(initialName);
  const [group, setGroup] = useState(initialGroup);
  const [timed, setTimed] = useState(false);
  const [error, setError] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim().replace(/\s+/g, " ");
    const same = exercises.find((ex) => ex.name.toLowerCase() === clean.toLowerCase());
    if (same) return onPick(same);
    const chosen = groups.find((g) => g === group);
    if (!clean) return setError("Type a name.");
    if (!chosen) return setError("Pick a muscle group.");
    onPick({ name: clean, group: chosen, timed: chosen !== "Cardio" && timed });
  };
  return (
    <form onSubmit={submit} className="flex-1 space-y-4 overflow-y-auto p-4 pb-8">
      <h2 className="text-xl font-bold">Add your own exercise</h2>
      <Field label="Name">
        <input className="field" autoComplete="off" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div>
        <span className="mb-1.5 block text-sm font-medium text-dust">Muscle group</span>
        <Groups groups={groups} value={group} onChange={setGroup} />
      </div>
      {group !== "Cardio" && (
        <Choice
          label="Counted in"
          value={timed}
          onChange={setTimed}
          options={[
            { value: false, label: "Reps" },
            { value: true, label: "Seconds" },
          ]}
        />
      )}
      {error && <p role="alert" className="text-bad">{error}</p>}
      <p className="text-sm text-dust">It joins your list once you save a workout with it.</p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onBack}>Back</Button>
        <Button type="submit" variant="primary" className="flex-1">Use this exercise</Button>
      </div>
    </form>
  );
};

export const ExercisePicker = ({
  initialGroup,
  history,
  groups: allGroups = MUSCLE_GROUPS,
  onPick,
  onClose,
}: {
  initialGroup: string;
  /** The exercises in each past workout, for ordering and for finding people's own. */
  history: Parameters<typeof listExercises>[0];
  groups?: readonly MuscleGroup[];
  onPick: (exercise: Picked) => void;
  onClose: () => void;
}) => {
  const [group, setGroup] = useState(initialGroup);
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const exercises = useMemo(() => listExercises(history), [history]);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  // Typing searches everything; the group buttons are for browsing.
  const shown = exercises.filter(
    (ex) =>
      allGroups.includes(ex.group) &&
      (words.length ? words.every((w) => ex.name.toLowerCase().includes(w)) : !group || ex.group === group),
  );
  const usual = words.length ? [] : shown.filter((ex) => ex.count).slice(0, USUAL);
  const sections = [
    { name: "You do most", group: "", exercises: usual },
    ...allGroups.map((g) => ({
      name: g as string,
      group: g as string,
      exercises: shown.filter((ex) => ex.group === g && !usual.includes(ex)),
    })),
  ].filter((s) => s.exercises.length);

  return (
    <Dialog title="Choose an exercise" onClose={onClose} sheet>
      <div className="flex h-full flex-col">
        {adding ? (
          <AddOwn
            initialName={search.trim()}
            initialGroup={group}
            groups={allGroups}
            exercises={exercises.filter((ex) => allGroups.includes(ex.group))}
            onPick={onPick}
            onBack={() => setAdding(false)}
          />
        ) : (
          <>
            <div className="space-y-3 border-b border-edge p-4">
              <div className="flex gap-2">
                <input
                  type="search"
                  className="field"
                  placeholder="Search exercises"
                  aria-label="Search exercises"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <Button variant="ghost" aria-label="Close" onClick={onClose} className="w-12 shrink-0 px-0">
                  <X size={20} />
                </Button>
              </div>
              <Groups groups={allGroups} value={group} onChange={(g) => setGroup(g === group ? "" : g)} />
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
              {sections.map((s) => (
                <section key={s.name}>
                  <h3 className="sticky top-0 flex items-center gap-2 bg-mat py-3 text-sm font-semibold text-dust">
                    {s.group && <GroupDot group={s.group} />}
                    {s.name}
                  </h3>
                  {s.exercises.map((ex) => (
                    <button
                      key={ex.name}
                      type="button"
                      onClick={() => onPick(ex)}
                      className="flex min-h-12 w-full items-center gap-2.5 rounded-lg px-3 text-left hover:bg-raised"
                    >
                      {!s.group && <GroupDot group={ex.group} />}
                      {ex.name}
                    </button>
                  ))}
                </section>
              ))}
              {!sections.length && <p className="pt-8 pb-2 text-dust">No exercise matches “{search}”.</p>}
              <Button className="mt-4 w-full" onClick={() => setAdding(true)}>
                <Plus size={18} /> Add your own exercise
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};

/** What the picker needs to know about a list of saved workouts. */
export const pickerHistory = (workouts: { exercises: { exercise: string; muscleGroup: string; seconds?: number }[] }[]) =>
  workouts.map((w) =>
    w.exercises.map((ex) => ({
      exercise: ex.exercise,
      muscleGroup: ex.muscleGroup,
      timed: kindOf(ex.exercise, ex.muscleGroup, !!ex.seconds) === "hold",
    })),
  );
