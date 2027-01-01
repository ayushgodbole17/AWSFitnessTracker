import { ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { BodyWeight } from "../components/BodyWeight";
import { LineChart } from "../components/LineChart";
import { GroupDot, Trend } from "../components/ui";
import { WorkoutsGate } from "../components/WorkoutsGate";
import { BODYWEIGHT, MUSCLE_GROUPS } from "../data/exercises";
import { analyze, topLine, type ExerciseStats, type GroupStats, type Session } from "../lib/analytics";
import { formatDay, formatDuration, formatKm, formatSeconds, formatVolume, formatWeight, plural, relativeDay } from "../lib/format";
import { groupColor } from "../lib/groups";
import type { Workout } from "../lib/types";
import { useWeights } from "../lib/useWeights";

const formatMinutes = (minutes: number) => `${Math.round(minutes)} min`;

const Figure = ({ value, label }: { value: string | number; label: string }) => (
  <div>
    <dd className="plate-type text-2xl md:text-3xl">{value}</dd>
    <dt className="text-sm text-dust">{label}</dt>
  </div>
);

const Exercise = ({ stats, color }: { stats: ExerciseStats; color: string }) => {
  const [open, setOpen] = useState(false);
  const { sessions, best, latest, weightType, kind } = stats;
  const weight = (v: number) => formatWeight(v, weightType);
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
          <span className="text-sm text-dust">{relativeDay(latest.date)}</span>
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
            {kind === "cardio" ? "Longest" : "Personal best"}: <strong>{main(best)}</strong>{" "}
            <span className="text-dust">on {formatDay(best.date)}</span>
          </p>
          {lift && !withBody && stats.name in BODYWEIGHT && (
            <p className="text-sm text-dust">
              <a href="#body-weight" className="font-semibold text-chalk underline">
                Add your body weight
              </a>{" "}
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
              <LineChart
                title="Volume (sets × reps × weight)"
                color={color}
                format={formatVolume}
                points={sessions.map((s) => ({ date: s.date, value: s.volume }))}
              />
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

const Group = ({ stats }: { stats: GroupStats }) => {
  const cardio = stats.name === "Cardio";
  const amount = cardio ? formatMinutes : formatVolume;
  const word = cardio ? "time" : "volume";
  return (
  <div className="mt-6 grid gap-8 md:grid-cols-2 md:items-start">
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        <Figure value={stats.sessions.length} label={stats.sessions.length === 1 ? "session" : "sessions"} />
        <Figure value={relativeDay(stats.sessions.at(-1)!.date)} label="last trained" />
        <Figure value={amount(stats.totalVolume / stats.sessions.length)} label={`average ${word} a session`} />
        <Figure value={amount(stats.totalVolume)} label={`total ${word}`} />
      </dl>
      <p className="text-dust">
        Most work went into <strong className="text-chalk">{stats.topExercise}</strong>.
        {stats.trend !== null && (
          <>
            {" "}{cardio ? "Time" : "Volume"} since the session before: <Trend value={stats.trend} />
          </>
        )}
      </p>
      {stats.sessions.length > 1 && (
        <LineChart
          title={`${stats.name} ${word} by session`}
          color={groupColor(stats.name)}
          format={amount}
          points={stats.sessions.map((s) => ({ date: s.date, value: s.volume }))}
        />
      )}
    </div>
    <ul>
      {stats.exercises.map((ex) => (
        <Exercise key={ex.name} stats={ex} color={groupColor(stats.name)} />
      ))}
    </ul>
  </div>
  );
};

const Overview = ({ workouts }: { workouts: Workout[] }) => {
  const { data: weights } = useWeights();
  const groups = useMemo(() => analyze(workouts, weights), [workouts, weights]);
  const top = useMemo(() => topLine(workouts), [workouts]);
  const names = [...new Set<string>([...MUSCLE_GROUPS, ...groups.keys()])];
  const [selected, setSelected] = useState<string | null>(null);
  const active = (selected && groups.get(selected)) || groups.get(names.find((n) => groups.has(n)) ?? "");

  return (
    <>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        <Figure value={top.total} label={top.total === 1 ? "workout" : "workouts"} />
        <Figure value={top.daysTrained} label="days trained" />
        <Figure value={top.last7Days} label="in the last 7 days" />
        {top.avgSeconds && <Figure value={formatDuration(top.avgSeconds)} label="average workout" />}
      </dl>

      <div role="group" aria-label="Muscle group" className="mt-8 grid grid-cols-3 gap-2 sm:flex sm:flex-wrap">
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

      {active && <Group key={active.name} stats={active} />}
      <BodyWeight />
    </>
  );
};

export const Progress = () => (
  <>
    <h1 className="plate-type mb-6 text-3xl md:text-4xl">Progress</h1>
    <WorkoutsGate>{(workouts) => <Overview workouts={workouts} />}</WorkoutsGate>
  </>
);
