import { AuthError, getToken } from "./auth";
import type { Exercise, Workout } from "./types";

const BASE_URL = import.meta.env.VITE_API_BASE_URL as string;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

interface Options {
  method?: string;
  query?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
}

const send = async (path: string, token: string, o: Options) => {
  const query = o.query ? `?${new URLSearchParams(o.query)}` : "";
  try {
    return await fetch(`${BASE_URL}${path}${query}`, {
      method: o.method ?? "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(o.body ? { "Content-Type": "application/json" } : {}),
      },
      body: o.body ? JSON.stringify(o.body) : undefined,
      signal: AbortSignal.timeout(o.timeoutMs ?? 15_000),
    });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ApiError(0, timedOut ? "The server took too long to answer." : "Can't reach the server. Check your connection.");
  }
};

const request = async (path: string, options: Options = {}): Promise<any> => {
  let response = await send(path, await getToken(), options);
  if (response.status === 401) response = await send(path, await getToken(true), options);
  if (!response.ok) {
    // A 400 carries a sentence written for the person using the app.
    const message = response.status === 400 ? (await response.json().catch(() => null))?.message : null;
    if (typeof message === "string") throw new ApiError(400, message);
    throw new ApiError(
      response.status,
      response.status >= 500 ? "The server hit an error. Try again in a moment." : "The server rejected that request.",
    );
  }
  return response.json().catch(() => null);
};

export const isRetryable = (error: unknown) =>
  error instanceof ApiError ? error.status === 0 || error.status >= 500 : !(error instanceof AuthError);

// --- stored records vary by age, so clean them once, here -----------------

const num = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const text = (value: unknown) => (typeof value === "string" ? value : "");

const normalizeExercise = (raw: any): Exercise => {
  const weight = num(raw?.weight);
  const seconds = num(raw?.seconds);
  const distanceKm = num(raw?.distanceKm);
  return {
    muscleGroup: text(raw?.muscleGroup) || "Other",
    exercise: text(raw?.exercise) || "Unnamed exercise",
    sets: num(raw?.sets),
    reps: num(raw?.reps),
    weight,
    weightType: text(raw?.weightType) || "kg",
    isAssistance: weight < 0 || raw?.isAssistance === true,
    ...(seconds > 0 ? { seconds } : {}),
    ...(distanceKm > 0 ? { distanceKm } : {}),
    ...(text(raw?.note) ? { note: text(raw.note) } : {}),
  };
};

export const normalizeWorkout = (raw: any): Workout => {
  const date = text(raw?.workoutDate).slice(0, 10);
  const duration = num(raw?.durationSeconds);
  return {
    workoutID: String(raw?.workoutID ?? ""),
    userID: text(raw?.userID) || undefined,
    workoutName: text(raw?.workoutName) || "Untitled workout",
    workoutDate: /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) ? date : "",
    startedAt: text(raw?.startedAt) || null,
    endedAt: text(raw?.endedAt) || null,
    durationSeconds: duration > 0 ? duration : null,
    exercises: Array.isArray(raw?.exercises) ? raw.exercises.map(normalizeExercise) : [],
  };
};

// --- endpoints -------------------------------------------------------------

export type WorkoutPayload = Omit<Workout, "userID"> & { userID: string };

/** Newest first. */
export const getWorkouts = async (email: string): Promise<Workout[]> => {
  const data = await request("/GetPastWorkouts", { query: { email } });
  // Anything but a list means the read failed. Showing "no workouts" would be a lie.
  if (!Array.isArray(data)) throw new ApiError(502, "The server sent back something unexpected.");
  return data.map(normalizeWorkout).sort((a, b) => b.workoutDate.localeCompare(a.workoutDate));
};

/** New workouts carry an ID made on the device, so retrying a save can't create a copy. */
export const saveWorkout = ({ isNew, payload }: { isNew: boolean; payload: WorkoutPayload }) =>
  request(isNew ? "/saveWorkout" : "/updateWorkout", { method: "POST", body: payload });

export const deleteWorkout = (workoutID: string, userID: string) =>
  request("/deleteWorkout", { method: "DELETE", query: { workoutID, userID } });

// --- body weight -------------------------------------------------------------

export interface BodyWeight {
  /** YYYY-MM-DD */
  date: string;
  kg: number;
}

/** Oldest first. */
export const getWeights = async (): Promise<BodyWeight[]> => {
  const data = await request("/bodyWeight");
  if (!Array.isArray(data)) throw new ApiError(502, "The server sent back something unexpected.");
  return data.sort((a, b) => a.date.localeCompare(b.date));
};

export const saveWeight = (entry: BodyWeight) => request("/bodyWeight", { method: "POST", body: entry });

export const deleteWeight = (date: string) => request("/bodyWeight", { method: "DELETE", query: { date } });

// --- height --------------------------------------------------------------------

export interface Profile {
  heightCm: number | null;
}

export const getProfile = async (): Promise<Profile> => ({ heightCm: num((await request("/profile"))?.heightCm) || null });

export const saveProfile = (profile: { heightCm: number }) => request("/profile", { method: "POST", body: profile });

// --- goals ---------------------------------------------------------------------

export interface Goal {
  id: string;
  muscleGroup: string;
  exercise: string;
  /** 0 means body weight alone. */
  weight: number;
  weightType: string;
  reps?: number;
  seconds?: number;
}

export const getGoals = async (): Promise<Goal[]> => {
  const data = await request("/goals");
  if (!Array.isArray(data)) throw new ApiError(502, "The server sent back something unexpected.");
  return data;
};

export const saveGoal = (goal: Goal) => request("/goals", { method: "POST", body: goal });

export const deleteGoal = (id: string) => request("/goals", { method: "DELETE", query: { id } });

// --- group leaderboard ---------------------------------------------------------

export interface Group {
  code: string;
  name: string;
  /** Days a week everyone is aiming for. */
  challengeDays: number | null;
  /** More than one name means a tie. */
  lastWeek: { winners: string[]; points: number } | null;
  members: { nickname: string; you: boolean; days: number; records: number; points: number; wins: number }[];
}

export const getGroup = async (): Promise<Group | null> => (await request("/group"))?.group ?? null;

/** With a code it joins that group; without one it starts a new group. */
export const joinGroup = async (body: { nickname: string; code?: string; name?: string }): Promise<Group> =>
  (await request("/group", { method: "POST", body })).group;

/** 0 removes the challenge. */
export const setChallenge = async (days: number): Promise<Group> =>
  (await request("/challenge", { method: "POST", body: { days } })).group;

export const leaveGroup = () => request("/group", { method: "DELETE" });
