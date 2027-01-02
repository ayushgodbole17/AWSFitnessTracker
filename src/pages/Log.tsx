import { useIsMutating } from "@tanstack/react-query";
import { ChevronDown, Minus, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Barbell, toPlates } from "../components/Barbell";
import { ExercisePicker, pickerHistory } from "../components/ExercisePicker";
import { Button, Choice, Field, GroupDot, Message } from "../components/ui";
import { BODYWEIGHT, kindOf } from "../data/exercises";
import { useEmail } from "../lib/auth";
import { startRest, useNow, useRest } from "../lib/clock";
import {
  clearDraft,
  draftKey,
  EMPTY_EXERCISE,
  fromWorkout,
  newDraft,
  toDraftExercise,
  toExercise,
  useDraft,
  type Draft,
  type DraftExercise,
} from "../lib/draft";
import { describe, formatDay, formatDuration, formatTime, plural, todayISO } from "../lib/format";
import type { Workout } from "../lib/types";
import { SAVE_KEY, useSaveWorkout, useWorkouts } from "../lib/useWorkouts";

const REST_PRESETS = [60, 90, 120, 180];

type Load = "assisted" | "bodyweight" | "weighted";

const NumberField = ({
  label,
  value,
  step,
  onChange,
}: {
  label: string;
  value: string;
  step: number;
  onChange: (value: string) => void;
}) => {
  const nudge = (by: number) => onChange(String(Math.max(0, Math.round(((Number(value) || 0) + by) * 100) / 100)));
  const button = "grid w-11 shrink-0 place-items-center text-dust hover:bg-raised hover:text-chalk";
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-dust" htmlFor={`n-${label}`}>
        {label}
      </label>
      <div className="flex h-14 overflow-hidden rounded-[10px] border border-edge bg-floor focus-within:border-chalk">
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} className={button} onClick={() => nudge(-step)}>
          <Minus size={18} />
        </button>
        <input
          id={`n-${label}`}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="plate-type w-full min-w-0 bg-transparent text-center text-xl outline-none placeholder:text-edge"
        />
        <button type="button" aria-label={`More ${label.toLowerCase()}`} className={button} onClick={() => nudge(step)}>
          <Plus size={18} />
        </button>
      </div>
    </div>
  );
};

const Elapsed = ({ startedAt }: { startedAt: number }) => {
  const now = useNow(30_000);
  return (
    <p className="text-dust">
      Started {formatTime(startedAt)}, {formatDuration(Math.max(0, (now - startedAt) / 1000))} in
    </p>
  );
};

const WorkoutForm = ({ editing }: { editing?: Workout }) => {
  const email = useEmail()!;
  const navigate = useNavigate();
  const { data: workouts = [] } = useWorkouts();
  const save = useSaveWorkout();
  // Shared across screens, so leaving and coming back mid-save can't save twice.
  const saving = useIsMutating({ mutationKey: SAVE_KEY }) > 0;
  const rest = useRest();

  const key = draftKey(email, editing?.workoutID);
  const [draft, update] = useDraft(key, () => (editing ? fromWorkout(editing) : newDraft()));
  const [picking, setPicking] = useState(false);
  const [oneSet, setOneSet] = useState(false);
  const [noting, setNoting] = useState(false);

  const { exercises, currentExercise: current, editIndex } = draft;
  const setCurrent = (patch: Partial<DraftExercise>) =>
    update((d) => ({ currentExercise: { ...d.currentExercise, ...patch } }));

  const history = useMemo(() => [...pickerHistory(workouts), exercises], [workouts, exercises]);
  const kind = kindOf(current.exercise, current.muscleGroup, current.timed);
  const usesBodyweight = current.exercise in BODYWEIGHT;
  const load: Load = current.unweighted ? "bodyweight" : current.isAssistance ? "assisted" : "weighted";

  const entriesOf = (exercise: string) =>
    workouts
      .filter((w) => w.workoutID !== editing?.workoutID)
      .flatMap((w) => w.exercises.filter((ex) => ex.exercise === exercise).map((ex) => ({ ex, w })));
  const entries = current.exercise ? entriesOf(current.exercise) : [];
  const previous = entries[0];
  const lastNote = entries.find(({ ex }) => ex.note);

  const addExercise = () => {
    if (!current.exercise) return void toast.error("Choose an exercise first.");
    if (kind === "cardio" && !(Number(current.time) > 0)) return void toast.error("Enter how many minutes you did.");
    if (kind === "hold" && (!(Number(current.sets) > 0) || !(Number(current.time) > 0)))
      return void toast.error("Enter your sets and seconds.");
    if (kind === "lift") {
      if (!(Number(current.sets) > 0) || !(Number(current.reps) > 0))
        return void toast.error("Enter your sets and reps.");
      if (current.weight === "" && !current.unweighted)
        return void toast.error(usesBodyweight ? "Enter a weight, or switch to Bodyweight." : "Enter a weight.");
    }

    update((d: Draft) => ({
      exercises:
        d.editIndex === null
          ? [...d.exercises, d.currentExercise]
          : d.exercises.map((ex, i) => (i === d.editIndex ? d.currentExercise : ex)),
      editIndex: null,
      startedAt: d.startedAt ?? (editing ? null : Date.now()),
      currentExercise:
        oneSet && d.editIndex === null
          ? { ...d.currentExercise, sets: "1", reps: "", weight: "", time: "", distance: "", note: "" }
          : { ...EMPTY_EXERCISE, muscleGroup: d.currentExercise.muscleGroup },
    }));
    setNoting(false);
    if (editIndex === null && !editing) startRest();
  };

  const removeExercise = (index: number) => {
    const before = { exercises, editIndex, currentExercise: current };
    update({
      exercises: exercises.filter((_, i) => i !== index),
      ...(editIndex === null
        ? {}
        : index === editIndex
          ? { editIndex: null, currentExercise: EMPTY_EXERCISE }
          : { editIndex: index < editIndex ? editIndex - 1 : editIndex }),
    });
    toast(`${exercises[index]!.exercise} removed`, { action: { label: "Undo", onClick: () => update(before) } });
  };

  const repeat = (w: Workout) =>
    update({
      workoutName: w.workoutName,
      // Old notes stay with the old workout; they show up under "Last time".
      exercises: w.exercises.map((ex) => ({ ...toDraftExercise(ex), note: "" })),
      startedAt: Date.now(),
    });

  const submit = async () => {
    if (!exercises.length) return void toast.error("Add at least one exercise first.");
    if (current.exercise && (kind === "lift" ? current.reps : current.time))
      return void toast.error(`${current.exercise} isn't on the bar yet. Add it or clear it, then save.`);
    if (!draft.workoutDate) return void toast.error("Pick a date.");
    if (draft.workoutDate > todayISO()) return void toast.error("The date can't be in the future.");

    const now = Date.now();
    const startedAt = draft.startedAt ?? now;
    try {
      await save.mutateAsync({
        isNew: !editing,
        payload: {
          userID: email,
          workoutID: draft.workoutID,
          workoutName: draft.workoutName.trim() || "Untitled workout",
          workoutDate: draft.workoutDate,
          // Editing later must not change how long the workout took.
          startedAt: editing ? editing.startedAt : new Date(startedAt).toISOString(),
          endedAt: editing ? editing.endedAt : new Date(now).toISOString(),
          durationSeconds: editing ? editing.durationSeconds : Math.round((now - startedAt) / 1000),
          exercises: exercises.map(toExercise),
        },
      });
      clearDraft(key);
      toast.success(editing ? "Changes saved" : "Workout saved");
      if (editing) navigate("/history");
    } catch (error) {
      toast.error(`Not saved, but still on this device. ${(error as Error).message}`);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <h1 className="plate-type text-3xl md:text-4xl">{editing ? "Edit workout" : "Log a workout"}</h1>
        {!editing && draft.startedAt && <Elapsed startedAt={draft.startedAt} />}
      </div>

      <div className="mt-4">
        <Barbell plates={toPlates(exercises)} />
      </div>

      <div className="mt-6 grid gap-8 md:grid-cols-[1.1fr_1fr] md:items-start">
        <section className="space-y-4 rounded-2xl bg-mat p-3 sm:p-4 md:p-5">
          <div>
            <span className="mb-1.5 block text-sm font-medium text-dust">Exercise</span>
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="field flex items-center justify-between gap-3 text-left"
            >
              <span className={`flex items-center gap-2.5 ${current.exercise ? "font-semibold" : "text-dust"}`}>
                {current.exercise && <GroupDot group={current.muscleGroup} />}
                {current.exercise || "Choose an exercise"}
              </span>
              <ChevronDown size={18} className="shrink-0 text-dust" />
            </button>
            {previous && (
              <p className="mt-2 text-sm text-dust">
                Last time, {formatDay(previous.w.workoutDate)}:{" "}
                <strong className="text-chalk">
                  {describe(previous.ex)}
                </strong>
              </p>
            )}
            {lastNote && (
              <p className="mt-1 text-sm break-words text-dust">
                Note from {formatDay(lastNote.w.workoutDate)}: <strong className="text-chalk">{lastNote.ex.note}</strong>
              </p>
            )}
          </div>

          <div className="grid gap-3 min-[350px]:grid-cols-2">
            {kind === "cardio" ? (
              <>
                <NumberField label="Minutes" step={1} value={current.time} onChange={(time) => setCurrent({ time })} />
                <NumberField
                  label="Distance in km, optional"
                  step={0.5}
                  value={current.distance}
                  onChange={(distance) => setCurrent({ distance })}
                />
              </>
            ) : (
              <>
                <NumberField label="Sets" step={1} value={current.sets} onChange={(sets) => setCurrent({ sets })} />
                {kind === "hold" ? (
                  <NumberField label="Seconds" step={5} value={current.time} onChange={(time) => setCurrent({ time })} />
                ) : (
                  <NumberField label="Reps" step={1} value={current.reps} onChange={(reps) => setCurrent({ reps })} />
                )}
              </>
            )}
          </div>
          {usesBodyweight && (
            <Choice<Load>
              label="How you did it"
              value={load}
              onChange={(next) =>
                setCurrent({
                  unweighted: next === "bodyweight",
                  isAssistance: next === "assisted",
                  // A number typed as help shouldn't turn into added weight.
                  ...(next === load ? {} : { weight: "" }),
                })
              }
              options={[
                { value: "assisted", label: "Assisted" },
                { value: "bodyweight", label: "Bodyweight" },
                { value: "weighted", label: "Weighted" },
              ]}
            />
          )}
          {kind !== "cardio" && !current.unweighted && (
            <NumberField
              label={
                usesBodyweight
                  ? current.isAssistance
                    ? "How much help"
                    : "Added weight"
                  : kind === "hold"
                    ? "Weight, optional"
                    : current.isAssistance
                      ? "Assistance weight"
                      : "Weight"
              }
              step={current.weightType === "lb" ? 5 : 2.5}
              value={current.weight}
              onChange={(weight) => setCurrent({ weight })}
            />
          )}

          {kind !== "cardio" && !current.unweighted && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice
              label="Unit on the weight or machine"
              value={current.weightType}
              onChange={(weightType) => setCurrent({ weightType })}
              options={[
                { value: "kg", label: "kg" },
                { value: "lb", label: "lb" },
                { value: "machine", label: "No unit" },
              ]}
            />
            {kind === "lift" && !usesBodyweight && (
              <Choice
                label="Lift"
                value={current.isAssistance}
                onChange={(isAssistance) => setCurrent({ isAssistance })}
                options={[
                  { value: false, label: "Regular" },
                  { value: true, label: "Assisted" },
                ]}
              />
            )}
          </div>
          )}

          {noting || current.note ? (
            <Field label="Note for next time">
              <input
                className="field"
                placeholder="Seat on hole 4"
                maxLength={200}
                autoFocus={noting}
                value={current.note}
                onChange={(e) => setCurrent({ note: e.target.value })}
              />
            </Field>
          ) : (
            current.exercise && (
              <Button variant="ghost" className="-ml-4" onClick={() => setNoting(true)}>
                <NotebookPen size={17} /> Add a note
              </Button>
            )
          )}

          {editIndex === null && kind !== "cardio" && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-chalk"
                checked={oneSet}
                onChange={(e) => {
                  setOneSet(e.target.checked);
                  if (e.target.checked) setCurrent({ sets: "1" });
                }}
              />
              Log one set at a time
            </label>
          )}

          <div className="flex gap-2">
            <Button variant={exercises.length ? "quiet" : "primary"} className="flex-1" onClick={addExercise}>
              {editIndex !== null ? "Update exercise" : oneSet ? "Add set" : "Add exercise"}
            </Button>
            {(editIndex !== null || current.exercise) && (
              <Button
                variant="ghost"
                onClick={() => {
                  setNoting(false);
                  update({ editIndex: null, currentExercise: EMPTY_EXERCISE });
                }}
              >
                Clear
              </Button>
            )}
          </div>

          {exercises.length > 0 && !editing && (
            <div>
              <span className="mb-1.5 block text-sm font-medium text-dust">Start a rest timer</span>
              <div className="grid grid-cols-4 gap-2">
                {REST_PRESETS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={rest.duration === s}
                    onClick={() => startRest(s)}
                    className={`min-h-11 rounded-lg border text-sm font-semibold hover:bg-raised ${
                      rest.duration === s ? "border-dust" : "border-edge text-dust"
                    }`}
                  >
                    {s < 120 ? `${s} s` : `${s / 60} min`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-5">
          {exercises.length > 0 ? (
            <>
              <h2 className="text-xl font-bold">{plural(toPlates(exercises).length, "exercise")} on the bar</h2>
              <ol>
                {exercises.map((ex, i) => (
                  <li
                    key={i}
                    className={`flex items-center gap-3 border-b border-raised py-1.5 ${i === editIndex ? "bg-mat" : ""}`}
                  >
                    <GroupDot group={ex.muscleGroup} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{ex.exercise}</p>
                      <p className="text-sm text-dust">{describe(toExercise(ex))}</p>
                      {ex.note && <p className="text-sm break-words text-dust">Note: {ex.note}</p>}
                    </div>
                    <Button
                      variant="ghost"
                      className="w-11 px-0"
                      aria-label={`Edit ${ex.exercise}`}
                      onClick={() => update({ editIndex: i, currentExercise: ex })}
                    >
                      <Pencil size={17} />
                    </Button>
                    <Button
                      variant="ghost"
                      className="-ml-3 w-11 px-0"
                      aria-label={`Remove ${ex.exercise}`}
                      onClick={() => removeExercise(i)}
                    >
                      <Trash2 size={17} />
                    </Button>
                  </li>
                ))}
              </ol>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Workout name">
                  <input
                    className="field"
                    placeholder="Push day"
                    maxLength={100}
                    value={draft.workoutName}
                    onChange={(e) => update({ workoutName: e.target.value })}
                  />
                </Field>
                <Field label="Date">
                  <input
                    type="date"
                    className="field"
                    max={todayISO()}
                    value={draft.workoutDate}
                    onChange={(e) => update({ workoutDate: e.target.value })}
                  />
                </Field>
              </div>
              <Button variant="primary" className="w-full" disabled={saving} onClick={submit}>
                {saving ? "Saving…" : editing ? "Save changes" : "Save workout"}
              </Button>
            </>
          ) : (
            <>
              <div>
                <h2 className="text-xl font-bold">The bar is empty</h2>
                <p className="mt-1 text-dust">
                  {workouts.length && !editing
                    ? "Add your first exercise, or repeat a recent workout and adjust the weights."
                    : "Add your first exercise and it slides on as a plate."}
                </p>
              </div>
              {!editing && (
                <ul>
                  {workouts.slice(0, 6).map((w) => (
                    <li key={w.workoutID}>
                      <button
                        type="button"
                        onClick={() => repeat(w)}
                        className="flex w-full items-center gap-4 border-b border-raised py-2.5 text-left hover:bg-mat"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold">{w.workoutName}</span>
                          <span className="text-sm text-dust">{formatDay(w.workoutDate)}</span>
                        </span>
                        <span className="w-28 shrink-0">
                          <Barbell size="sm" plates={toPlates(w.exercises)} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {editing && (
            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                navigate("/history");
                clearDraft(key);
              }}
            >
              Discard changes
            </Button>
          )}
        </section>
      </div>

      {picking && (
        <ExercisePicker
          initialGroup={current.muscleGroup}
          history={history}
          onClose={() => setPicking(false)}
          onPick={({ name: exercise, group: muscleGroup, timed }) => {
            // Start from how this was done last time; a first go is plain bodyweight.
            const last = entriesOf(exercise)[0]?.ex;
            const bodyweight = exercise in BODYWEIGHT;
            setCurrent({
              muscleGroup,
              exercise,
              timed,
              unweighted: bodyweight && !last?.weight,
              isAssistance: bodyweight && !!last && last.weight < 0,
              weightType: last?.weight ? last.weightType : "kg",
            });
            setPicking(false);
          }}
        />
      )}
    </>
  );
};

export const LogWorkout = () => <WorkoutForm />;

export const EditWorkout = () => {
  const { id } = useParams();
  const { data, isPending } = useWorkouts();
  const navigate = useNavigate();
  const workout = data?.find((w) => w.workoutID === id);
  if (workout) return <WorkoutForm key={workout.workoutID} editing={workout} />;
  if (isPending) return <p className="py-16 text-dust">Loading your workout…</p>;
  return (
    <Message
      title="Workout not found"
      body="It may have been deleted on another device."
      action={<Button onClick={() => navigate("/history")}>Back to history</Button>}
    />
  );
};
