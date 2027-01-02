import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { BodyWeight } from "../components/BodyWeight";
import { Goals } from "../components/Goals";
import { Insights } from "../components/Insights";
import { LineChart } from "../components/LineChart";
import { Recap } from "../components/Recap";
import { Button, Choice, GroupDot, Trend } from "../components/ui";
import { WorkoutsGate } from "../components/WorkoutsGate";
import { BODYWEIGHT, MUSCLE_GROUPS } from "../data/exercises";
import { analyze, topLine, type ExerciseStats, type GroupStats, type Session } from "../lib/analytics";
import { formatDay, formatDuration, formatKm, formatSeconds, formatVolume, formatWeight, parseDay, plural, relativeDay, toISO, todayISO } from "../lib/format";
import { groupColor } from "../lib/groups";
import type { Workout } from "../lib/types";
import { fromKg } from "../lib/units";
import { useWeights } from "../lib/useWeights";

const formatMinutes = (minutes: number) => `${Math.round(minutes)} min`;

const Figure = ({ value, label }: { value: string | number; label: string }) => (
  <div>
    <dd className="plate-type text-2xl md:text-3xl">{value}</dd>
    <dt className="text-sm text-dust">{label}</dt>
  </div>
);

interface Context {
  /** False when only part of the history is showing, so a best may not be the best ever. */
  allTime: boolean;
  onAddWeight: () => void;
}

const Exercise = ({ stats, color, allTime, onAddWeight }: { stats: ExerciseStats; color: string } & Context) => {
  const [open, setOpen] = useState(false);
  const { sessions, best, latest, weightType, kind } = stats;
  const weight = (v: number) => formatWeight(fromKg(v, weightType), weightType);
  const lift = kind === "lift";
  const main = (s: Session) => (lift ? weight(s.maxWeight) : formatSeconds(s.seconds));
  const withBody = sessions.every((s) => s.maxLoad !== null);
  const hasDistance = sessions.some((s) => s.distanceKm > 0);
  return (
    <li className="border-b border-raised">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-16 w-full items-center gap-3 py-2 text-left hover:bg-mat"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{stats.name}</span>
          <span className="text-sm text-dust">
            {relativeDay(latest.date)}
            {stats.unitless && ", no unit"}
          </span>
        </span>
        <span className="text-right">
          <span className="block font-semibold">{main(latest)}</span>
          <Trend value={stats.weightTrend} />
        </span>
        <ChevronDown size={18} aria-hidden className={`shrink-0 text-dust ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-6 rounded-2xl bg-mat p-4 mb-4">
          <p>
            {kind === "cardio" ? "Longest" : allTime ? "Personal best" : "Best in this period"}: <strong>{main(best)}</strong>{" "}
            <span className="text-dust">on {formatDay(best.date)}</span>
            {stats.oneRepMax !== null && (
              <span className="block text-dust">
                Estimated one-rep max: about <strong className="text-chalk">{Math.round(fromKg(stats.oneRepMax, weightType))} {weightType}</strong>
              </span>
            )}
          </p>
          {lift && !withBody && !stats.unitless && stats.name in BODYWEIGHT && (
            <p className="text-sm text-dust">
              <button type="button" onClick={onAddWeight} className="min-h-11 font-semibold text-chalk underline">
                Add your body weight
              </button>{" "}
              to count it in these charts.
            </p>
          )}
          {sessions.length > 1 && !lift ? (
            <>
              <LineChart
                title={kind === "cardio" ? "Time" : "Longest hold"}
                color={color}
                format={formatSeconds}
                points={sessions.map((s) => ({ date: s.date, value: s.seconds }))}
              />
              {hasDistance && (
                <LineChart
                  title="Distance"
                  color={color}
                  format={formatKm}
                  points={sessions.map((s) => ({ date: s.date, value: s.distanceKm }))}
                />
              )}
            </>
          ) : sessions.length > 1 ? (
            <>
              <LineChart
                title={withBody ? "Heaviest, with body weight" : "Heaviest weight"}
                color={color}
                format={withBody ? (v) => `${Math.round(v * 10) / 10} kg` : weight}
                points={sessions.map((s) => ({ date: s.date, value: withBody ? s.maxLoad! : s.maxWeight }))}
              />
              {sessions.some((s) => s.volume > 0) && (
                <LineChart
                  title={stats.unitless ? "Volume (sets × reps × number)" : "Volume in kg (sets × reps × weight)"}
                  color={color}
                  format={formatVolume}
                  points={sessions.map((s) => ({ date: s.date, value: s.volume }))}
                />
              )}
            </>
          ) : (
            <p className="text-dust">Log this once more to see a chart.</p>
          )}
          <table className="w-full text-sm">
            <caption className="mb-2 text-left font-medium text-dust">
              Last {Math.min(sessions.length, 5)} of {plural(sessions.length, "session")}
            </caption>
            <thead className="text-left text-dust">
              <tr>
                <th className="pb-1 font-medium">Date</th>
                <th className="pb-1 text-right font-medium">Sets</th>
                <th className="pb-1 text-right font-medium">{lift ? "Heaviest" : "Time"}</th>
                {(lift || hasDistance) && (
                  <th className="pb-1 text-right font-medium">{lift ? "Volume" : "Distance"}</th>
                )}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {sessions.slice(-5).reverse().map((s, i) => (
                <tr key={i} className="border-t border-raised">
                  <td className="py-2">{formatDay(s.date)}</td>
                  <td className="py-2 text-right">{s.sets}</td>
                  <td className="py-2 text-right">{main(s)}</td>
                  {(lift || hasDistance) && (
                    <td className="py-2 text-right">{lift ? formatVolume(s.volume) : formatKm(s.distanceKm)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
};

const Group = ({ stats, ...context }: { stats: GroupStats } & Context) => {
  const cardio = stats.name === "Cardio";
  const amount = cardio ? formatMinutes : (sets: number) => String(Math.round(sets));
  const word = cardio ? "time" : "sets";
  return (
  <div className="mt-6 grid gap-8 md:grid-cols-2 md:items-start">
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        <Figure value={stats.sessions.length} label={stats.sessions.length === 1 ? "session" : "sessions"} />
        <Figure value={relativeDay(stats.sessions.at(-1)!.date)} label="last trained" />
        <Figure value={amount(stats.total / stats.sessions.length)} label={`average ${word} a session`} />
        <Figure value={amount(stats.total)} label={`total ${word}`} />
      </dl>
      <p className="text-dust">
        Most {cardio ? "time" : "sets"} went into <strong className="text-chalk">{stats.topExercise}</strong>.
        {stats.trend !== null && (
          <>
            {" "}{cardio ? "Time" : "Sets"} since the session before: <Trend value={stats.trend} />
          </>
        )}
      </p>
      {stats.sessions.length > 1 && (
        <LineChart
          title={`${stats.name} ${word} by session`}
          color={groupColor(stats.name)}
          format={amount}
          points={stats.sessions.map((s) => ({ date: s.date, value: s.amount }))}
        />
      )}
    </div>
    <ul>
      {stats.exercises.map((ex) => (
        <Exercise key={`${ex.name} ${ex.unitless}`} stats={ex} color={groupColor(stats.name)} {...context} />
      ))}
    </ul>
  </div>
  );
};

const Overview = ({ workouts }: { workouts: Workout[] }) => {
  const top = useMemo(() => topLine(workouts), [workouts]);
  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <Figure value={top.total} label={top.total === 1 ? "workout" : "workouts"} />
        <Figure value={top.daysTrained} label="days trained" />
        <Figure value={top.last7Days} label="in the last 7 days" />
        {top.avgSeconds && <Figure value={formatDuration(top.avgSeconds)} label="average workout" />}
      </dl>
      <Recap workouts={workouts} />
      <Goals workouts={workouts} />
      <Insights workouts={workouts} />
      <BodyWeight />
    </>
  );
};

type Range = "3" | "12" | "all";

const startOf = (range: Range) => {
  if (range === "all") return "";
  const d = parseDay(todayISO());
  d.setMonth(d.getMonth() - Number(range));
  return toISO(d);
};

const Exercises = ({ workouts, onAddWeight }: { workouts: Workout[]; onAddWeight: () => void }) => {
  const { data: weights } = useWeights();
  const [range, setRange] = useState<Range>("all");
  const [selected, setSelected] = useState<string | null>(null);
  const groups = useMemo(() => {
    const since = startOf(range);
    return analyze(since ? workouts.filter((w) => w.workoutDate >= since) : workouts, weights);
  }, [workouts, weights, range]);
  const names = [...new Set<string>([...MUSCLE_GROUPS, ...groups.keys()])];
  const active = (selected && groups.get(selected)) || groups.get(names.find((n) => groups.has(n)) ?? "");

  return (
    <>
      <div className="sm:max-w-sm">
        <Choice<Range>
          label="Show"
          value={range}
          onChange={setRange}
          options={[
            { value: "3", label: "3 months" },
            { value: "12", label: "1 year" },
            { value: "all", label: "Everything" },
          ]}
        />
      </div>

      <div role="group" aria-label="Muscle group" className="mt-4 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
        {names.map((name) => (
          <button
            key={name}
            type="button"
            disabled={!groups.has(name)}
            aria-pressed={name === active?.name}
            onClick={() => setSelected(name)}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-semibold disabled:opacity-40 ${
              name === active?.name ? "bg-chalk text-floor" : "bg-mat hover:bg-raised"
            }`}
          >
            <GroupDot group={name} />
            {name}
          </button>
        ))}
      </div>

      {active ? (
        <Group key={active.name} stats={active} allTime={range === "all"} onAddWeight={onAddWeight} />
      ) : (
        <div className="py-10">
          <p className="text-dust">No workouts in this period.</p>
          <Button className="mt-4" onClick={() => setRange("all")}>
            Show everything
          </Button>
        </div>
      )}
    </>
  );
};

const Views = ({ workouts }: { workouts: Workout[] }) => {
  const [view, setView] = useState<"overview" | "exercises">("overview");
  const addWeight = () => {
    setView("overview");
    requestAnimationFrame(() => document.getElementById("body-weight")?.scrollIntoView());
  };
  return (
    <>
      <div className="mb-8 sm:max-w-sm">
        <Choice
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: "overview", label: "Overview" },
            { value: "exercises", label: "Exercises" },
          ]}
        />
      </div>
      {view === "overview" ? (
        <Overview workouts={workouts} />
      ) : (
        <Exercises workouts={workouts} onAddWeight={addWeight} />
      )}
    </>
  );
};

export const Progress = () => (
  <>
    <h1 className="plate-type mb-4 text-3xl md:text-4xl">Progress</h1>
    <WorkoutsGate>{(workouts) => <Views workouts={workouts} />}</WorkoutsGate>
  </>
);
