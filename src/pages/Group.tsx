import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button, Choice, Dialog, Field, Message } from "../components/ui";
import { getGroup, joinGroup, leaveGroup, type Group as GroupData } from "../lib/api";
import { useEmail } from "../lib/auth";
import { plural } from "../lib/format";

const Start = ({ onJoined }: { onJoined: (group: GroupData) => void }) => {
  const [joining, setJoining] = useState(true);
  const [form, setForm] = useState({ code: "", name: "", nickname: "" });
  const join = useMutation({ mutationFn: joinGroup, onSuccess: onJoined });
  const bind = (key: keyof typeof form, maxLength: number) => ({
    className: "field",
    required: true,
    maxLength,
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    join.mutate(joining ? { code: form.code.trim(), nickname: form.nickname } : { name: form.name, nickname: form.nickname });
  };
  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      <p className="text-dust">A weekly leaderboard for you and the people you train with.</p>
      <Choice
        label="Do you have an invite code?"
        value={joining}
        onChange={(value) => {
          setJoining(value);
          join.reset();
        }}
        options={[
          { value: true, label: "Join a group" },
          { value: false, label: "Start a group" },
        ]}
      />
      {joining ? (
        <Field label="Invite code">
          <input {...bind("code", 20)} autoCapitalize="characters" autoComplete="off" />
        </Field>
      ) : (
        <Field label="Group name">
          <input {...bind("name", 40)} autoComplete="off" />
        </Field>
      )}
      <Field
        label="Your nickname"
        hint="Your group sees this, your days trained, records and points. Not your email or your workouts."
      >
        <input {...bind("nickname", 20)} autoComplete="nickname" />
      </Field>
      {join.error && <p role="alert" className="text-bad">{join.error.message}</p>}
      <Button type="submit" variant="primary" className="w-full" disabled={join.isPending}>
        {join.isPending ? "One moment…" : joining ? "Join group" : "Start group"}
      </Button>
    </form>
  );
};

const Board = ({ group, onLeft }: { group: GroupData; onLeft: () => void }) => {
  const [leaving, setLeaving] = useState(false);
  const leave = useMutation({
    mutationFn: leaveGroup,
    onSuccess: onLeft,
    onError: (error) => toast.error(`Still in the group. ${error.message}`),
  });
  const copy = () =>
    navigator.clipboard.writeText(group.code).then(
      () => toast.success("Invite code copied"),
      () => toast.error("Couldn't copy. Type the code out instead."),
    );
  return (
    <div className="grid gap-8 md:grid-cols-[1.4fr_1fr] md:items-start">
      <section>
        <h2 className="text-xl font-bold break-words">{group.name}</h2>
        <p className="text-dust">This week, Monday to Sunday</p>
        <ol className="mt-3">
          {group.members.map((m) => (
            <li
              key={m.nickname}
              className={`flex items-center gap-4 border-b border-raised px-3 py-3 ${m.you ? "rounded-lg bg-mat" : ""}`}
            >
              <span className="plate-type w-7 shrink-0 text-xl text-dust">
                {1 + group.members.filter((other) => other.points > m.points).length}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {m.nickname}
                  {m.you && " (you)"}
                </span>
                <span className="text-sm text-dust">
                  {plural(m.days, "day")}, {plural(m.records, "record")}
                </span>
              </span>
              <span className="text-right">
                <span className="plate-type text-2xl">{m.points}</span> <span className="text-sm text-dust">pts</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-dust">
          10 points for each day you train and 5 for each personal record, up to 10 records a week. Scores restart every
          Monday.
        </p>
      </section>
      <section className="rounded-2xl bg-mat p-4">
        <h2 className="font-bold">Invite someone</h2>
        <p className="text-dust">They enter this code on their Group screen.</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="plate-type text-xl select-all">{group.code}</span>
          <Button onClick={copy}>
            <Copy size={16} /> Copy
          </Button>
        </div>
        <Button variant="ghost" className="mt-4 w-full" onClick={() => setLeaving(true)}>
          Leave group
        </Button>
      </section>
      {leaving && (
        <Dialog title="Leave group" onClose={() => setLeaving(false)}>
          <div className="p-6">
            <h2 className="text-xl font-bold">Leave {group.name}?</h2>
            <p className="mt-2 text-dust">You'll disappear from the leaderboard. Your workouts stay as they are.</p>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setLeaving(false)}>
                Stay
              </Button>
              <Button variant="danger" disabled={leave.isPending} onClick={() => leave.mutate()}>
                Leave
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};

export const Group = () => {
  const client = useQueryClient();
  const key = ["group", useEmail()];
  const { data, error, isPending, isFetching, refetch } = useQuery({ queryKey: key, queryFn: getGroup, staleTime: 0 });
  const set = (group: GroupData | null) => client.setQueryData(key, group);
  return (
    <>
      <h1 className="plate-type mb-4 text-3xl md:text-4xl">Group</h1>
      {isPending ? (
        <p role="status" className="py-8 text-dust">Loading your group…</p>
      ) : data ? (
        <Board group={data} onLeft={() => set(null)} />
      ) : error ? (
        <Message
          title="Couldn't load your group"
          body={error.message}
          action={<Button disabled={isFetching} onClick={() => refetch()}>Try again</Button>}
        />
      ) : (
        <Start onJoined={set} />
      )}
    </>
  );
};
