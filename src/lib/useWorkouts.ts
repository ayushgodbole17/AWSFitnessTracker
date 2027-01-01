import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { deleteWorkout, getWorkouts, saveWorkout } from "./api";
import { useEmail } from "./auth";
import { readJson, writeJson } from "./storage";
import type { Workout } from "./types";

interface Cached {
  at: number;
  workouts: Workout[];
}

const queryKey = (email: string | null) => ["workouts", email];

/** Shows the last known list straight away, then refreshes it in the background. */
export const useWorkouts = () => {
  const email = useEmail();
  const cacheKey = `workouts:${email}`;
  return useQuery({
    queryKey: queryKey(email),
    queryFn: async () => {
      const workouts = await getWorkouts(email!);
      writeJson(cacheKey, { at: Date.now(), workouts } satisfies Cached);
      return workouts;
    },
    enabled: !!email,
    initialData: () => {
      const cached = readJson<Cached>(cacheKey)?.workouts;
      return Array.isArray(cached) ? cached : undefined;
    },
    initialDataUpdatedAt: 0,
  });
};

export const SAVE_KEY = ["save-workout"];

export const useSaveWorkout = () => {
  const client = useQueryClient();
  const email = useEmail();
  return useMutation({
    mutationKey: SAVE_KEY,
    mutationFn: saveWorkout,
    onSuccess: () => void client.invalidateQueries({ queryKey: queryKey(email) }),
  });
};

export const useDeleteWorkout = () => {
  const client = useQueryClient();
  const email = useEmail();
  const key = queryKey(email);
  return useMutation({
    mutationFn: (workoutID: string) => deleteWorkout(workoutID, email!),
    onMutate: async (workoutID) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<Workout[]>(key);
      client.setQueryData<Workout[]>(key, (old) => old?.filter((w) => w.workoutID !== workoutID));
      return { previous };
    },
    onError: (error, _id, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      toast.error(`Workout not deleted. ${error.message}`);
    },
    onSuccess: () => toast.success("Workout deleted"),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
};
