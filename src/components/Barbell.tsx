import { groupColor } from "../lib/groups";
import { plural } from "../lib/format";

interface Plate {
  name: string;
  group: string;
  sets: number;
}

/** One plate per exercise, in order. Sets logged one at a time share a plate. */
export const toPlates = (exercises: { exercise: string; muscleGroup: string; sets: number | string }[]) => {
  const plates = new Map<string, Plate>();
  for (const ex of exercises) {
    const plate = plates.get(ex.exercise) ?? { name: ex.exercise, group: ex.muscleGroup, sets: 0 };
    plate.sets += Number(ex.sets) || 0;
    plates.set(ex.exercise, plate);
  }
  return [...plates.values()];
};

/** A loaded bar: colour is the muscle group, height is the number of sets. */
export const Barbell = ({ plates, size = "lg" }: { plates: Plate[]; size?: "sm" | "lg" }) => {
  const large = size === "lg";
  return (
    <div
      role="img"
      aria-label={
        plates.length
          ? `Loaded bar: ${plates.map((p) => `${p.name}, ${plural(p.sets, "set")}`).join("; ")}`
          : "Empty bar"
      }
      className={`relative flex items-center overflow-hidden ${large ? "h-28" : "h-9"}`}
    >
      <span className={`absolute inset-x-0 rounded-full bg-edge ${large ? "h-2" : "h-[3px]"}`} />
      <span className={`relative shrink-0 rounded-sm bg-dust ${large ? "ml-10 h-9 w-3" : "ml-2 h-3.5 w-1"}`} />
      <span className={`relative flex h-full min-w-0 items-center ${large ? "ml-0.5 gap-0.5" : "ml-px gap-px"}`}>
        {plates.map((p) => (
          <span
            key={p.name}
            title={`${p.name}, ${plural(p.sets, "set")}`}
            className={`plate min-w-1 shrink ${large ? "w-5 rounded-[5px]" : "w-2 rounded-[2px]"}`}
            style={{
              height: `${40 + Math.min(Math.max(p.sets, 1), 6) * 10}%`,
              background: groupColor(p.group),
            }}
          />
        ))}
      </span>
    </div>
  );
};
