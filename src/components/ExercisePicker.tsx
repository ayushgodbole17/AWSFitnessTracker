import { useState } from "react";
import { X } from "lucide-react";
import { EXERCISES_BY_GROUP, MUSCLE_GROUPS } from "../data/exercises";
import { Button, Dialog, GroupDot } from "./ui";

export const ExercisePicker = ({
  initialGroup,
  onPick,
  onClose,
}: {
  initialGroup: string;
  onPick: (group: string, exercise: string) => void;
  onClose: () => void;
}) => {
  const [group, setGroup] = useState(initialGroup);
  const [search, setSearch] = useState("");
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  // Typing searches everything; the group buttons are for browsing.
  const groups = MUSCLE_GROUPS.filter((g) => words.length || !group || g === group)
    .map((g) => ({
      name: g,
      exercises: EXERCISES_BY_GROUP[g].filter((ex) => words.every((w) => ex.toLowerCase().includes(w))),
    }))
    .filter((g) => g.exercises.length);

  return (
    <Dialog title="Choose an exercise" onClose={onClose} sheet>
      <div className="flex h-full flex-col">
        <div className="space-y-3 border-b border-edge p-4">
          <div className="flex gap-2">
            <input
              type="search"
              className="field"
              placeholder="Search exercises"
              aria-label="Search exercises"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <Button variant="ghost" aria-label="Close" onClick={onClose} className="w-12 shrink-0 px-0">
              <X size={20} />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {MUSCLE_GROUPS.map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={g === group}
                onClick={() => setGroup(g === group ? "" : g)}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold ${
                  g === group ? "bg-chalk text-floor" : "bg-raised hover:bg-edge"
                }`}
              >
                <GroupDot group={g} />
                {g}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8">
          {groups.map((g) => (
            <section key={g.name}>
              <h3 className="sticky top-0 flex items-center gap-2 bg-mat py-3 text-sm font-semibold text-dust">
                <GroupDot group={g.name} />
                {g.name}
              </h3>
              {g.exercises.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => onPick(g.name, ex)}
                  className="block min-h-12 w-full rounded-lg px-3 text-left hover:bg-raised"
                >
                  {ex}
                </button>
              ))}
            </section>
          ))}
          {!groups.length && <p className="py-10 text-dust">No exercise matches “{search}”. Try a shorter word.</p>}
        </div>
      </div>
    </Dialog>
  );
};
