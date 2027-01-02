import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { saveProfile, saveWeight } from "../lib/api";
import { useEmail } from "../lib/auth";
import { todayISO } from "../lib/format";
import { readText, writeText } from "../lib/storage";
import { profileKey, useProfile } from "../lib/useProfile";
import { Button, Dialog, Field } from "./ui";

/** Height, and today's weight. Weight is only required the first time. */
export const BodyDetailsDialog = ({ heightCm, onClose }: { heightCm: number | null; onClose: () => void }) => {
  const client = useQueryClient();
  const email = useEmail();
  const first = heightCm === null;
  const [height, setHeight] = useState(heightCm ? String(heightCm) : "");
  const [weight, setWeight] = useState("");
  const save = useMutation({
    mutationFn: async () => {
      // Height goes last: it is what marks this as done, so a failure asks again.
      if (weight) await saveWeight({ date: todayISO(), kg: Number(weight) });
      await saveProfile({ heightCm: Number(height) });
    },
    onSuccess: () => {
      client.setQueryData(profileKey(email), { heightCm: Number(height) });
      void client.invalidateQueries({ queryKey: ["weights", email] });
      toast.success("Saved");
      onClose();
    },
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };
  return (
    <Dialog title="Your height and weight" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 p-6">
        <div>
          <h2 className="text-xl font-bold">Your height and weight</h2>
          <p className="mt-1 text-dust">
            Your weight is used to work out what you really lift on pull-ups and dips. Only you can see these.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Height in cm" hint="5 ft 9 in is 175">
            <input
              className="field"
              type="number"
              inputMode="decimal"
              step="any"
              min={100}
              max={250}
              required
              value={height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </Field>
          <Field label="Weight in kg" hint={first ? "150 lb is 68" : "Optional"}>
            <input
              className="field"
              type="number"
              inputMode="decimal"
              step="any"
              min={20}
              max={400}
              required={first}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </Field>
        </div>
        {save.error && <p role="alert" className="text-bad">Not saved. {save.error.message}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>{first ? "Skip for now" : "Cancel"}</Button>
          <Button type="submit" variant="primary" disabled={save.isPending}>{save.isPending ? "Saving…" : "Save"}</Button>
        </div>
      </form>
    </Dialog>
  );
};

/** Asks once after signing in. Skipping is remembered on this device. */
export const FirstTimeDetails = () => {
  const key = `details-skipped:${useEmail()}`;
  const [skipped, setSkipped] = useState(() => readText(key) !== null);
  const { data } = useProfile(!skipped);
  if (skipped || !data || data.heightCm !== null) return null;
  return (
    <BodyDetailsDialog
      heightCm={null}
      onClose={() => {
        writeText(key, "1");
        setSkipped(true);
      }}
    />
  );
};
