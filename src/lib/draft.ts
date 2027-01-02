import { useSyncExternalStore } from "react";
import { BODYWEIGHT, kindOf } from "../data/exercises";
import { todayISO } from "./format";
import { readJson, remove, writeJson } from "./storage";
import type { Exercise, Workout } from "./types";

// The workout being typed. Lives outside React so it survives tab switches,
// and is written to disk on every change so it survives everything else.

export interface DraftExercise {
  muscleGroup: string;
  exercise: string;
  sets: string;
  reps: string;
  weight: string;
  weightType: string;
  isAssistance: boolean;
  /** Nothing added, nothing taken off: just your own body weight. */
  unweighted: boolean;
  /** Seconds for holds, minutes for cardio. */
  time: string;
  distance: string;
  /** One of their own exercises, counted in seconds. */
  timed: boolean;
  note: string;
}

export interface Draft {
  workoutID: string;
  workoutName: string;
  workoutDate: string;
  exercises: DraftExercise[];
  currentExercise: DraftExercise;
  editIndex: number | null;
  startedAt: number | null;
}

export const EMPTY_EXERCISE: DraftExercise = {
  muscleGroup: "",
  exercise: "",
  sets: "",
  reps: "",
  weight: "",
  weightType: "kg",
  isAssistance: false,
  unweighted: false,
  time: "",
  distance: "",
  timed: false,
  note: "",
};

// randomUUID only exists on https pages; the site is still reachable over http.
export const newID = () =>
  crypto.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0]! & (15 >> (Number(c) / 4)))).toString(16),
  );

export const emptyDraft = (): Draft => ({
  workoutID: newID(),
  workoutName: "",
  workoutDate: todayISO(),
  exercises: [],
  currentExercise: EMPTY_EXERCISE,
  editIndex: null,
  startedAt: null,
});

const round = (n: number) => Math.round(n * 100) / 100;

export const isTimed = (ex: Exercise) => kindOf(ex.exercise, ex.muscleGroup, !!ex.seconds) === "hold";

export const toDraftExercise = (ex: Exercise): DraftExercise => ({
  muscleGroup: ex.muscleGroup,
  exercise: ex.exercise,
  weightType: ex.weightType,
  isAssistance: ex.isAssistance,
  sets: String(ex.sets),
  reps: String(ex.reps),
  weight: String(Math.abs(ex.weight)),
  unweighted: ex.weight === 0 && ex.exercise in BODYWEIGHT,
  time: ex.seconds ? String(ex.muscleGroup === "Cardio" ? round(ex.seconds / 60) : ex.seconds) : "",
  distance: ex.distanceKm ? String(ex.distanceKm) : "",
  timed: isTimed(ex),
  note: ex.note ?? "",
});

export const toExercise = (d: DraftExercise): Exercise => {
  const kind = kindOf(d.exercise, d.muscleGroup, d.timed);
  const weight = d.unweighted || kind === "cardio" ? 0 : Math.abs(Number(d.weight));
  const isAssistance = kind === "lift" && !d.unweighted && d.isAssistance;
  const time = Number(d.time) || 0;
  return {
    muscleGroup: d.muscleGroup,
    exercise: d.exercise,
    sets: kind === "cardio" ? 1 : Number(d.sets),
    reps: kind === "lift" ? Number(d.reps) : 0,
    weight: isAssistance && weight ? -weight : weight,
    weightType: weight ? d.weightType : "kg",
    isAssistance,
    ...(kind === "lift" ? {} : { seconds: Math.round(kind === "cardio" ? time * 60 : time) }),
    ...(kind === "cardio" && Number(d.distance) > 0 ? { distanceKm: Number(d.distance) } : {}),
    ...(d.note.trim() ? { note: d.note.trim() } : {}),
  };
};

export const fromWorkout = (w: Workout): Draft => ({
  ...emptyDraft(),
  workoutID: w.workoutID,
  workoutName: w.workoutName,
  workoutDate: w.workoutDate || todayISO(),
  exercises: w.exercises.map(toDraftExercise),
  startedAt: w.startedAt ? Date.parse(w.startedAt) || null : null,
});

const cleanExercise = (raw: any): DraftExercise => ({
  muscleGroup: String(raw?.muscleGroup ?? ""),
  exercise: String(raw?.exercise ?? ""),
  sets: String(raw?.sets ?? ""),
  reps: String(raw?.reps ?? ""),
  weight: String(raw?.weight ?? "").replace("-", ""),
  weightType: String(raw?.weightType || "kg"),
  isAssistance: raw?.isAssistance === true,
  unweighted: raw?.unweighted === true,
  time: String(raw?.time ?? ""),
  distance: String(raw?.distance ?? ""),
  timed: raw?.timed === true,
  note: String(raw?.note ?? ""),
});

const load = (key: string): Draft | null => {
  const raw = readJson<any>(key);
  if (!raw || typeof raw !== "object") return null;
  const exercises = Array.isArray(raw.exercises) ? raw.exercises.map(cleanExercise) : [];
  const index = raw.editIndex;
  return {
    workoutID: String(raw.workoutID || newID()),
    workoutName: String(raw.workoutName ?? ""),
    // An empty draft left open overnight should not keep yesterday's date.
    workoutDate: exercises.length && raw.workoutDate ? String(raw.workoutDate) : todayISO(),
    exercises,
    currentExercise: cleanExercise(raw.currentExercise),
    editIndex: Number.isInteger(index) && index >= 0 && index < exercises.length ? index : null,
    startedAt: typeof raw.startedAt === "number" ? raw.startedAt : null,
  };
};

const drafts = new Map<string, Draft>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const LEGACY_KEY = "currentWorkout";

export const draftKey = (email: string, workoutID?: string) =>
  workoutID ? `draft:${email}:${workoutID}` : `draft:${email}`;

const getDraft = (key: string, initial: () => Draft) => {
  let draft = drafts.get(key);
  if (!draft) {
    draft = load(key) ?? initial();
    drafts.set(key, draft);
  }
  return draft;
};

/** Hands over a workout left unfinished in the previous version of the app. */
export const newDraft = (): Draft => {
  const legacy = load(LEGACY_KEY);
  remove(LEGACY_KEY);
  return legacy ?? emptyDraft();
};

export const clearDraft = (key: string) => {
  drafts.delete(key);
  remove(key);
  notify();
};

export const useDraft = (key: string, initial: () => Draft) => {
  const draft = useSyncExternalStore(subscribe, () => getDraft(key, initial));
  const update = (patch: Partial<Draft> | ((d: Draft) => Partial<Draft>)) => {
    const current = getDraft(key, initial);
    const next = { ...current, ...(typeof patch === "function" ? patch(current) : patch) };
    drafts.set(key, next);
    writeJson(key, next);
    notify();
  };
  return [draft, update] as const;
};
