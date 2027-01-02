import { Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { formatDay, todayISO } from "../lib/format";
import { useWeightChanges, useWeights } from "../lib/useWeights";
import { useProfile } from "../lib/useProfile";
import { BodyDetailsDialog } from "./BodyDetails";
import { LineChart } from "./LineChart";
import { Button, Field } from "./ui";

const kg = (value: number) => `${Math.round(value * 10) / 10} kg`;

export const BodyWeight = () => {
  const { data: weights = [], error } = useWeights();
  const { save, remove } = useWeightChanges();
  const { data: profile } = useProfile();
  const [editingHeight, setEditingHeight] = useState(false);
  const height = profile?.heightCm ?? null;
  const latest = weights.at(-1);
  const [value, setValue] = useState("");
  const [date, setDate] = useState(todayISO());

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({ date, kg: Number(value) }, { onSuccess: () => setValue("") });
  };

  return (
    <section id="body-weight" className="mt-12 border-t border-raised pt-8">
      <h2 className="text-xl font-bold">Body weight</h2>
      <p className="text-dust">Used to work out what you really lift on pull-ups, dips and push-ups. Only you can see it.</p>
      {profile && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4">
          <p>
            {height ? <>Height <strong>{height} cm</strong></> : "No height added yet"}
            {height && latest && (
              <span className="text-dust">
                , BMI <strong className="text-chalk">{(latest.kg / (height / 100) ** 2).toFixed(1)}</strong>. A rough guide:
                it can't tell muscle from fat.
              </span>
            )}
          </p>
          <Button variant="ghost" className="-ml-4" onClick={() => setEditingHeight(true)}>
            {height ? "Change height" : "Add height"}
          </Button>
        </div>
      )}
      {editingHeight && <BodyDetailsDialog heightCm={height} onClose={() => setEditingHeight(false)} />}
      <div className="mt-4 grid gap-8 md:grid-cols-2 md:items-start">
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Weight in kg">
              <input
                className="field"
                type="number"
                inputMode="decimal"
                step="any"
                min={20}
                max={400}
                required
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </Field>
            <Field label="Weighed on">
              <input
                className="field"
                type="date"
                max={todayISO()}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" className="w-full" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save body weight"}
          </Button>
          {error && <p role="alert" className="text-bad">Couldn't load your body weight. {error.message}</p>}
        </form>
        {weights.length > 0 && (
          <div>
            {weights.length > 1 && (
              <LineChart
                title="Body weight"
                color="var(--color-chalk)"
                format={kg}
                points={weights.map((w) => ({ date: w.date, value: w.kg }))}
              />
            )}
            <ul>
              {weights.slice(-4).reverse().map((w) => (
                <li key={w.date} className="flex items-center gap-3 border-b border-raised">
                  <span className="flex-1 text-dust">{formatDay(w.date)}</span>
                  <strong>{kg(w.kg)}</strong>
                  <Button
                    variant="ghost"
                    className="w-11 px-0"
                    aria-label={`Remove body weight from ${formatDay(w.date)}`}
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(w.date)}
                  >
                    <Trash2 size={17} />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
};
