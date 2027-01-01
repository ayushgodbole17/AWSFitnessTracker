import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import type { Workout } from "../lib/types";
import { useWorkouts } from "../lib/useWorkouts";
import { Button, Message } from "./ui";

/** Loading, failed and empty states shared by the screens that read history. */
export const WorkoutsGate = ({ children }: { children: (workouts: Workout[]) => ReactNode }) => {
  const { data, error, isFetching, refetch } = useWorkouts();
  const navigate = useNavigate();

  if (data?.length)
    return (
      <>
        {error && (
          <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-x-4 rounded-[10px] bg-mat pl-4 text-dust">
            Showing your last saved copy. {error.message}
            <Button variant="ghost" disabled={isFetching} onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        )}
        {children(data)}
      </>
    );
  if (isFetching)
    return (
      <div role="status" aria-label="Loading your workouts" className="space-y-3 pt-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-16 rounded-[10px] bg-mat motion-safe:animate-pulse" />
        ))}
      </div>
    );
  if (error)
    return (
      <Message
        title="Couldn't load your workouts"
        body={error.message}
        action={<Button onClick={() => refetch()}>Try again</Button>}
      />
    );
  return (
    <Message
      title="Nothing here yet"
      body="Log your first workout and it shows up here."
      action={
        <Button variant="primary" onClick={() => navigate("/log")}>
          Log a workout
        </Button>
      }
    />
  );
};
