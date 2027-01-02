import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button, Choice, Dialog, Field, Message } from "../components/ui";
import { getGroup, joinGroup, leaveGroup, setChallenge, type Group as GroupData } from "../lib/api";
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

const joinNames = (names: string[]) =>
  names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

const Challenge = ({ group, onChange }: { group: GroupData; onChange: (group: GroupData) => void }) => {
  const [choosing, setChoosing] = useState(false);
  const save = useMutation({
    mutationFn: setChallenge,
    onSuccess: (next) => {
      onChange(next);
      setChoosing(false);
    },
  });
  const target = group.challengeDays;
  const there = group.members.filter((m) => target && m.days >= target).length;
  return (
    <section className="mb-8 rounded-2xl bg-mat p-4">
      <h2 className="font-bold">Weekly challenge</h2>
      {target ? (
        <p className="text-dust">
          Everyone trains <strong className="text-chalk">{plural(target, "day")}</strong>.{" "}
          {there === group.members.length ? (
            <strong className="text-good">Done for this week.</strong>
          ) : (
            `${there} of ${group.members.length} there so far.`
          )}
        </p>
      ) : (
        <p className="text-dust">One target for the whole group, such as everyone training 4 days.</p>
      )}
      <Button className="mt-3" onClick={() => setChoosing(true)}>
        {target ? "Change challenge" : "Set a challenge"}
      </Button>
      {choosing && (
        <Dialog title="Weekly challenge" onClose={() => setChoosing(false)}>
          <div className="p-5">
            <h2 className="text-xl font-bold">How many days a week?</h2>
            <p className="mt-1 text-dust">It applies to everyone in {group.name}, every week, until someone changes it.</p>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {[1, 2, 3, 4, 5, 6, 7].map((days) => (
                <Button
                  key={days}
                  variant={days === target ? "primary" : "quiet"}
                  aria-pressed={days === target}
                  aria-label={plural(days, "day")}
                  disabled={save.isPending}
                  onClick={() => save.mutate(days)}
                >
                  {days}
                </Button>
              ))}
            </div>
            {save.error && <p role="alert" className="mt-3 text-bad">Not saved. {save.error.message}</p>}
            <div className="mt-5 flex justify-end gap-2">
              {target && (
                <Button variant="danger" disabled={save.isPending} onClick={() => save.mutate(0)}>
                  Remove challenge
                </Button>
              )}
              <Button variant="ghost" onClick={() => setChoosing(false)}>Cancel</Button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
};

const Board = ({
  group,
  onChange,
  onLeft,
}: {
  group: GroupData;
  onChange: (group: GroupData) => void;
  onLeft: () => void;
}) => {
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
        {group.lastWeek && (
          <p className="mt-1 break-words text-dust">
            Last week: <strong className="text-chalk">{joinNames(group.lastWeek.winners)}</strong>{" "}
            {group.lastWeek.winners.length > 1 ? "tied" : "won"} with {group.lastWeek.points} points
          </p>
        )}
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
                  {m.wins > 0 && `, ${plural(m.wins, "week")} won`}
                </span>
              </span>
              {group.challengeDays !== null && m.days >= group.challengeDays && (
                <Check size={18} aria-label="Challenge done" className="shrink-0 text-good" />
              )}
              <span className="text-right">
                <span className="plate-type text-2xl">{m.points}</span> <span className="text-sm text-dust">pts</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-dust">
          10 points for each day you train and 5 for each personal record, up to 10 records a week. Scores restart every
          Monday. Weeks won count once two people are in the group.
        </p>
      </section>
      <div>
        <Challenge group={group} onChange={onChange} />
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
      </div>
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
        <Board group={data} onChange={set} onLeft={() => set(null)} />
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
