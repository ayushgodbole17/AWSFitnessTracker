import { useMemo } from "react";
import { describe, plural, relativeDay } from "../lib/format";
import { groupColor } from "../lib/groups";
import { recordsAndStuck, setsThisWeek } from "../lib/insights";
import type { Workout } from "../lib/types";
import { GroupDot } from "./ui";

const SetsThisWeek = ({ workouts }: { workouts: Workout[] }) => {
  const rows = useMemo(() => setsThisWeek(workouts), [workouts]);
  const most = Math.max(...rows.map((r) => Math.max(r.sets, r.usual)));
  const percent = (n: number) => `${(n / most) * 100}%`;
  return (
    <section>
      <h2 className="text-xl font-bold">Sets this week</h2>
      {most === 0 ? (
        <p className="mt-1 text-dust">Nothing logged in the last five weeks. Your next workout starts this off.</p>
      ) : (
        <>
          <p className="text-dust">The line marks your usual week, averaged over the last four.</p>
          <ul className="mt-4 space-y-3">
            {rows.map((r) => (
              <li key={r.group}>
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-semibold">{r.group}</span>
                  <span className="text-dust">
                    <strong className="text-chalk">{r.sets}</strong>, usually {Math.round(r.usual)}
                  </span>
                </div>
                <div aria-hidden className="relative mt-1 h-2.5 rounded bg-mat">
                  <div className="h-full rounded" style={{ width: percent(r.sets), background: groupColor(r.group) }} />
                  {r.usual > 0 && (
                    <div
                      className="absolute -inset-y-0.5 w-0.5 -translate-x-full bg-chalk"
                      style={{ left: percent(r.usual) }}
                    />
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

export const Insights = ({ workouts }: { workouts: Workout[] }) => {
  const { records, stuck } = useMemo(() => recordsAndStuck(workouts), [workouts]);
  return (
    <div className="mt-10 grid gap-10 md:grid-cols-2 md:items-start">
      <SetsThisWeek workouts={workouts} />
      <div className="space-y-10">
        <section>
          <h2 className="text-xl font-bold">Recent records</h2>
          {records.length ? (
            <ul className="mt-2">
              {records.slice(0, 5).map(({ date, lift }) => (
                <li key={`${date}${lift.exercise}${lift.weightType}`} className="flex items-center gap-3 border-b border-raised py-2.5">
                  <GroupDot group={lift.muscleGroup} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{lift.exercise}</span>
                    <span className="text-sm text-dust">{describe(lift)}</span>
                  </span>
                  <span className="shrink-0 text-sm text-dust">{relativeDay(date)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-dust">Beat your best on any exercise and it shows up here.</p>
          )}
        </section>
        {stuck.length > 0 && (
          <section>
            <h2 className="text-xl font-bold">Stuck lifts</h2>
            <p className="text-dust">No new best for a while. Try more reps, a small jump in weight, or a lighter week.</p>
            <ul className="mt-2">
              {stuck.map(({ best, sessions }) => (
                <li key={`${best.exercise}${best.weightType}`} className="flex items-center gap-3 border-b border-raised py-2.5">
                  <GroupDot group={best.muscleGroup} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{best.exercise}</span>
                    <span className="text-sm text-dust">Best: {describe(best)}</span>
                  </span>
                  <span className="shrink-0 text-sm text-dust">{plural(sessions, "session")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
};
