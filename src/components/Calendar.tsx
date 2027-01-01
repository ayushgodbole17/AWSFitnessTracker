import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { formatMonth, parseDay, plural, toISO, todayISO } from "../lib/format";
import { weekStreaks } from "../lib/streaks";
import type { Workout } from "../lib/types";
import { Button } from "./ui";

const shiftMonth = (iso: string, by: number) => {
  const d = parseDay(iso);
  return toISO(new Date(d.getFullYear(), d.getMonth() + by, 1));
};

export const Calendar = ({ workouts }: { workouts: Workout[] }) => {
  const dates = useMemo(() => new Set(workouts.map((w) => w.workoutDate).filter(Boolean)), [workouts]);
  const streaks = useMemo(() => weekStreaks([...dates]), [dates]);
  const today = todayISO();
  const thisMonth = shiftMonth(today, 0);
  const [month, setMonth] = useState(thisMonth);

  const first = parseDay(month);
  const blanks = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const days = Array.from({ length }, (_, i) => toISO(new Date(first.getFullYear(), first.getMonth(), i + 1)));
  const trained = days.filter((d) => dates.has(d));

  return (
    <section aria-label="Training calendar" className="mb-8 rounded-2xl bg-mat p-4 sm:max-w-sm">
      <div className="flex items-center justify-between">
        <Button variant="ghost" aria-label="Month before" className="w-12 px-0" onClick={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft size={20} />
        </Button>
        <h2 className="font-bold">{formatMonth(month)}</h2>
        <Button
          variant="ghost"
          aria-label="Month after"
          className="w-12 px-0"
          disabled={month >= thisMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >
          <ChevronRight size={20} />
        </Button>
      </div>
      <div
        role="img"
        aria-label={
          trained.length
            ? `Trained on ${trained.map((d) => Number(d.slice(8))).join(", ")} ${formatMonth(month)}`
            : `No workouts in ${formatMonth(month)}`
        }
        className="mt-2 grid grid-cols-7 gap-1 text-center text-sm tabular-nums"
      >
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="pb-1 text-dust">{d}</span>
        ))}
        {days.map((d, i) => (
          <span
            key={d}
            style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined}
            className={`grid h-9 place-items-center rounded-lg ${
              dates.has(d) ? "bg-chalk font-bold text-floor" : d > today ? "text-edge" : "text-dust"
            } ${d === today ? "ring-2 ring-dust" : ""}`}
          >
            {i + 1}
          </span>
        ))}
      </div>
      <p className="mt-4 text-dust">
        <strong className="text-chalk">
          {streaks.current ? `${plural(streaks.current, "week")} in a row` : "No streak yet"}
        </strong>
        {streaks.best > streaks.current && `, best ${plural(streaks.best, "week")}`}
        {!streaks.current && ". Train once this week to start one."}
      </p>
    </section>
  );
};
