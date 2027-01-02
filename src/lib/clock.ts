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

// Phones only allow sound that a tap has set up, and a tap always starts a rest.
let audio: AudioContext | undefined;
const readySound = () => {
  try {
    audio ??= new AudioContext();
    audio.resume().catch(() => {});
  } catch {
    // No sound on this browser. The buzz and the bar still work.
  }
};

const alertRestOver = () => {
  navigator.vibrate?.([250, 120, 250, 120, 250]);
  if (audio?.state !== "running") return;
  for (const delay of [0, 0.35, 0.7]) {
    const at = audio.currentTime + delay;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = 880;
    volume.gain.setValueAtTime(0.35, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
    tone.connect(volume).connect(audio.destination);
    tone.start(at);
    tone.stop(at + 0.22);
  }
};

export const startRest = (duration = rest.duration) => {
  readySound();
  set({ endsAt: Date.now() + duration * 1000, duration });
};
export const stopRest = () => set({ ...rest, endsAt: 0 });

export const useRest = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => rest,
  );

const OVER_MS = 6_000;

/** Keeps the screen on while resting, then beeps, buzzes and clears the timer. */
export const useRestAlert = (endsAt: number) =>
  useEffect(() => {
    if (!endsAt) return;
    let lock: WakeLockSentinel | undefined;
    let over = false;
    const keepAwake = async () => {
      if (over || document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (over) void lock.release();
      } catch {
        // Not supported, or battery saver said no.
      }
    };
    void keepAwake();
    // The browser drops the lock whenever the app is hidden.
    document.addEventListener("visibilitychange", keepAwake);

    let clear: ReturnType<typeof setTimeout>;
    const ring = setTimeout(() => {
      // A phone that slept through the end wakes up late. An alert then is just noise.
      const late = Date.now() - endsAt;
      if (late < OVER_MS) alertRestOver();
      clear = setTimeout(stopRest, Math.max(0, OVER_MS - late));
    }, endsAt - Date.now());
    return () => {
      over = true;
      clearTimeout(ring);
      clearTimeout(clear);
      document.removeEventListener("visibilitychange", keepAwake);
      lock?.release().catch(() => {});
    };
  }, [endsAt]);
