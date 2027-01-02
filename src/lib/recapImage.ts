import { describe, formatDay, parseDay, plural, toISO } from "./format";
import type { WeekRecap } from "./insights";
import { shiftWeek } from "./streaks";

const W = 1080;
const H = 1350;
const M = 84;

const lastDay = (monday: string) => {
  const d = parseDay(shiftWeek(monday, 1));
  d.setDate(d.getDate() - 1);
  return toISO(d);
};

/** The week as a loaded bar: one plate per muscle group, taller for more sets. */
export const drawRecap = async (week: WeekRecap, previous: WeekRecap): Promise<Blob> => {
  const plate = (px: number) => `750 expanded ${px}px "Archivo Variable", sans-serif`;
  const text = (px: number, weight = 500) => `${weight} ${px}px "Archivo Variable", sans-serif`;
  await document.fonts.load(plate(100)).catch(() => {});

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const css = getComputedStyle(document.documentElement);
  const color = (name: string) => css.getPropertyValue(`--color-${name.toLowerCase()}`).trim() || "#b0bac4";
  const write = (value: string, x: number, y: number, font: string, fill = "chalk", maxWidth = W - M - x) => {
    ctx.font = font;
    ctx.fillStyle = color(fill);
    ctx.fillText(value, x, y, maxWidth);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    ctx.fillStyle = color(fill);
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  };

  ctx.fillStyle = color("floor");
  ctx.fillRect(0, 0, W, H);
  write("My week", M, 170, plate(104));
  write(`${formatDay(week.monday)} to ${formatDay(lastDay(week.monday))}`, M, 232, text(40), "dust");

  ctx.textAlign = "right";
  write("G Fitness", W - M, 232, plate(36), "dust", 300);
  ctx.textAlign = "left";

  // The bar
  const middle = 440;
  box(0, middle - 12, W, 24, 0, "edge");
  box(M, middle - 62, 32, 124, 8, "dust");
  const most = Math.max(1, ...week.groups.map((g) => g.sets));
  week.groups.forEach(({ group, sets }, i) => {
    const height = 120 + (sets / most) * 180;
    box(M + 42 + i * 84, middle - height / 2, 76, height, 16, group);
  });

  // Which plate is which
  week.groups.slice(0, 6).forEach(({ group, sets }, i) => {
    const x = M + (i % 3) * 310;
    const y = 670 + Math.floor(i / 3) * 58;
    box(x, y - 28, 12, 34, 4, group);
    write(`${group} ${sets}`, x + 28, y, text(36, 600), "chalk", 270);
  });

  // Each number with last week's under it
  const figures: [number, string, number][] = [
    [week.days, week.days === 1 ? "day" : "days", previous.days],
    [week.sets, week.sets === 1 ? "set" : "sets", previous.sets],
    [week.records.length, week.records.length === 1 ? "record" : "records", previous.records.length],
  ];
  figures.forEach(([value, label, before], i) => {
    const x = M + i * 310;
    write(String(value), x, 900, plate(112), "chalk", 290);
    write(label, x, 954, text(40, 600));
    write(`${before} the week before`, x, 1002, text(30), "dust", 290);
  });

  const lines = week.records.slice(0, 2).map((ex) => `${ex.exercise}: ${describe(ex)}`);
  const more = week.records.length - lines.length;
  if (more > 0) lines.push(`and ${plural(more, "more record")}`);
  if (week.cardioMinutes) lines.push(`${week.cardioMinutes} min of cardio`);
  lines.forEach((line, i) => write(line, M, 1092 + i * 50, text(36), i < 2 && week.records[i] ? "chalk" : "dust"));

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't make the image."))), "image/png"),
  );
};
