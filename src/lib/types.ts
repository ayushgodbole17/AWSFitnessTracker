export interface Exercise {
  muscleGroup: string;
  exercise: string;
  sets: number;
  reps: number;
  /** Negative means assisted (less negative = stronger). */
  weight: number;
  weightType: string;
  isAssistance: boolean;
  /** Per set. Holds and cardio only. */
  seconds?: number;
  distanceKm?: number;
  note?: string;
}

export interface Workout {
  workoutID: string;
  userID?: string;
  workoutName: string;
  /** YYYY-MM-DD, or "" when the stored record has no usable date. */
  workoutDate: string;
  startedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  exercises: Exercise[];
}
