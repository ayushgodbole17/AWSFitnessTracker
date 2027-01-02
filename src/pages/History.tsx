import { ChevronDown, Download, Pencil, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Barbell, toPlates } from "../components/Barbell";
import { Calendar } from "../components/Calendar";
import { Button, Dialog, GroupDot } from "../components/ui";
import { WorkoutsGate } from "../components/WorkoutsGate";
import { describe, formatDay, formatDuration, formatMonth, formatTime, plural, relativeDay, todayISO } from "../lib/format";
import { saveFile, toCsv } from "../lib/files";
import type { Workout } from "../lib/types";
import { useDeleteWorkout } from "../lib/useWorkouts";

const PAGE = 40;

const Row = ({ workout, onDelete }: { workout: Workout; onDelete: () => void }) => {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const plates = useMemo(() => toPlates(workout.exercises), [workout]);
  return (
    <li className="border-b border-raised">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-4 py-3 text-left hover:bg-mat"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">{workout.workoutName}</span>
          <span className="text-sm text-dust">
            {relativeDay(workout.workoutDate)}, {plural(plates.length, "exercise")}
            {workout.durationSeconds ? `, ${formatDuration(workout.durationSeconds)}` : ""}
          </span>
        </span>
        <span className="w-28 shrink-0 sm:w-44">
          <Barbell size="sm" plates={plates} />
        </span>
        <ChevronDown size={18} aria-hidden className={`shrink-0 text-dust ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="pb-4">
          {workout.startedAt && workout.endedAt && (
            <p className="mb-2 text-sm text-dust">
              {formatTime(workout.startedAt)} to {formatTime(workout.endedAt)}
            </p>
          )}
          <ul className="space-y-1">
            {workout.exercises.map((ex, i) => (
              <li key={i} className="flex items-baseline gap-2.5">
                <span className="self-center"><GroupDot group={ex.muscleGroup} /></span>
                <span className="min-w-0 flex-1 break-words">
                  {ex.exercise}
                  {ex.note && <span className="block text-sm text-dust">Note: {ex.note}</span>}
                </span>
                <span className="text-right text-sm text-dust">
                  {describe(ex)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => navigate(`/history/${encodeURIComponent(workout.workoutID)}/edit`)}>
              <Pencil size={16} /> Edit
            </Button>
            <Button variant="danger" onClick={onDelete}>
              <Trash2 size={16} /> Delete
            </Button>
          </div>
        </div>
      )}
    </li>
  );
};

const List = ({ workouts }: { workouts: Workout[] }) => {
  const [limit, setLimit] = useState(PAGE);
  const [deleting, setDeleting] = useState<Workout | null>(null);
  const remove = useDeleteWorkout();

  const months = useMemo(() => {
    const map = new Map<string, Workout[]>();
    for (const w of workouts.slice(0, limit)) {
      const month = formatMonth(w.workoutDate);
      map.set(month, [...(map.get(month) ?? []), w]);
    }
    return [...map];
  }, [workouts, limit]);

  return (
    <>
      <Calendar workouts={workouts} />
      <Button
        variant="ghost"
        className="-mt-4 -ml-4"
        onClick={() => saveFile(new File([toCsv(workouts)], `g-fitness-${todayISO()}.csv`, { type: "text/csv" }))}
      >
        <Download size={17} /> Download all workouts as a spreadsheet
      </Button>
      {months.map(([month, items]) => (
        <section key={month} className="mt-8 first:mt-0 md:grid md:grid-cols-[12rem_1fr] md:gap-8">
          <h2 className="py-3 text-xl font-bold">{month}</h2>
          <ul>
            {items.map((w) => (
              <Row key={w.workoutID} workout={w} onDelete={() => setDeleting(w)} />
            ))}
          </ul>
        </section>
      ))}
      {limit < workouts.length && (
        <Button className="mt-6 w-full" onClick={() => setLimit(limit + PAGE)}>
          Show older workouts
        </Button>
      )}
      {deleting && (
        <Dialog title="Delete workout" onClose={() => setDeleting(null)}>
          <div className="p-6">
            <h2 className="text-xl font-bold">Delete {deleting.workoutName}?</h2>
            <p className="mt-2 text-dust">
              The workout from {formatDay(deleting.workoutDate)} will be gone for good.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setDeleting(null)}>
                Keep it
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  remove.mutate(deleting.workoutID);
                  setDeleting(null);
                }}
              >
                Delete workout
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
};

export const History = () => (
  <>
    <h1 className="plate-type mb-4 text-3xl md:text-4xl">History</h1>
    <WorkoutsGate>{(workouts) => <List workouts={workouts} />}</WorkoutsGate>
  </>
);
