import { useEffect, useState, useSyncExternalStore } from "react";

/** Current time, re-read on a tick and whenever the tab comes back into view. */
export const useNow = (tickMs: number, active = true) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, tickMs);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [tickMs, active]);
  return now;
};

// The rest timer stores when rest ends, not a countdown: phones pause timers
// while the screen is off, which made the old one run slow.
interface Rest {
  endsAt: number;
  duration: number;
}

let rest: Rest = { endsAt: 0, duration: 90 };
const listeners = new Set<() => void>();
const set = (next: Rest) => {
  rest = next;
  listeners.forEach((l) => l());
};

export const startRest = (duration = rest.duration) =>
  set({ endsAt: Date.now() + duration * 1000, duration });
export const stopRest = () => set({ ...rest, endsAt: 0 });

export const useRest = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => rest,
  );
