import type { Workout } from "./types";

export const saveFile = (file: File) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};

const HEADINGS = [
  "Date", "Workout", "Minutes", "Exercise", "Muscle group", "Sets", "Reps", "Weight", "Unit", "Assisted", "Seconds", "Distance km", "Note",
];

const cell = (value: string | number) => {
  // Spreadsheets run text that starts like a formula; an apostrophe makes it plain text.
  const text = typeof value === "string" && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

/** One row per exercise, newest workout first. */
export const toCsv = (workouts: Workout[]) => {
  const rows = workouts.flatMap((w) =>
    w.exercises.map((ex) => [
      w.workoutDate,
      w.workoutName,
      w.durationSeconds ? Math.round(w.durationSeconds / 60) : "",
      ex.exercise,
      ex.muscleGroup,
      ex.sets,
      ex.reps || "",
      Math.abs(ex.weight),
      ex.weightType === "machine" ? "no unit" : ex.weightType,
      ex.weight < 0 ? "yes" : "",
      ex.seconds ?? "",
      ex.distanceKm ?? "",
      ex.note ?? "",
    ]),
  );
  // The first character tells Excel the file is UTF-8.
  return "\uFEFF" + [HEADINGS, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
};
