import { parseDay, toISO, todayISO } from "./format";

/** Monday of that day's week. */
export const mondayOf = (iso: string) => {
  const d = parseDay(iso);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISO(d);
};

export const shiftWeek = (monday: string, by: number) => {
  const d = parseDay(monday);
  d.setDate(d.getDate() + by * 7);
  return toISO(d);
};

/** Weeks in a row with at least one workout. This week only counts once you've trained. */
export const weekStreaks = (dates: string[]) => {
  const weeks = new Set(dates.map(mondayOf));
  const runFrom = (week: string) => {
    let length = 0;
    for (let w = week; weeks.has(w); w = shiftWeek(w, -1)) length++;
    return length;
  };
  const thisWeek = mondayOf(todayISO());
  const ends = [...weeks].filter((w) => !weeks.has(shiftWeek(w, 1)));
  return {
    current: runFrom(weeks.has(thisWeek) ? thisWeek : shiftWeek(thisWeek, -1)),
    best: Math.max(0, ...ends.map(runFrom)),
  };
};
