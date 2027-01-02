import { Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { saveFile } from "../lib/files";
import { plural, todayISO } from "../lib/format";
import { recapOf } from "../lib/insights";
import { drawRecap } from "../lib/recapImage";
import { mondayOf, shiftWeek } from "../lib/streaks";
import type { Workout } from "../lib/types";
import { Button, Choice, Dialog } from "./ui";

const RecapDialog = ({ workouts, onClose }: { workouts: Workout[]; onClose: () => void }) => {
  const thisWeek = mondayOf(todayISO());
  const [monday, setMonday] = useState(() =>
    workouts.some((w) => w.workoutDate >= thisWeek) ? thisWeek : shiftWeek(thisWeek, -1),
  );
  const week = useMemo(() => recapOf(workouts, monday), [workouts, monday]);
  const previous = useMemo(() => recapOf(workouts, shiftWeek(monday, -1)), [workouts, monday]);
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);

  // Drawn ahead of time: phones only open the share menu straight after a tap.
  useEffect(() => {
    if (!week.days) return;
    let url = "";
    let stale = false;
    drawRecap(week, previous).then(
      (blob) => {
        if (stale) return;
        url = URL.createObjectURL(blob);
        setImage({ file: new File([blob], `my-week-${week.monday}.png`, { type: "image/png" }), url });
      },
      (error: Error) => toast.error(error.message),
    );
    return () => {
      stale = true;
      setImage(null);
      URL.revokeObjectURL(url);
    };
  }, [week, previous]);

  const canShare = !!image && !!navigator.canShare?.({ files: [image.file] });
  const share = async () => {
    if (!image) return;
    if (!canShare) return saveFile(image.file);
    try {
      await navigator.share({ files: [image.file] });
    } catch (error) {
      // Closing the share menu counts as an error too.
      if ((error as Error).name !== "AbortError") saveFile(image.file);
    }
  };

  return (
    <Dialog title="Weekly recap" onClose={onClose}>
      <div className="space-y-4 p-4">
        <Choice
          label="Week"
          value={monday}
          onChange={setMonday}
          options={[
            { value: thisWeek, label: "This week" },
            { value: shiftWeek(thisWeek, -1), label: "Last week" },
          ]}
        />
        {!week.days ? (
          <p className="py-10 text-dust">No workouts that week.</p>
        ) : (
          <div className="mx-auto aspect-[4/5] max-h-[55dvh] overflow-hidden rounded-xl bg-floor">
            {image && (
              <img
                src={image.url}
                alt={`${plural(week.days, "day")} trained, ${plural(week.sets, "set")}, ${plural(week.records.length, "record")}`}
                className="h-full w-full"
              />
            )}
          </div>
        )}
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button variant="primary" className="flex-1" disabled={!image} onClick={share}>
            {canShare ? "Share image" : "Save image"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
};

export const Recap = ({ workouts }: { workouts: Workout[] }) => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="mt-5" onClick={() => setOpen(true)}>
        <Share2 size={17} /> Share your week
      </Button>
      {open && <RecapDialog workouts={workouts} onClose={() => setOpen(false)} />}
    </>
  );
};
