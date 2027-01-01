import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Barbell } from "../components/Barbell";
import { Button, Field } from "../components/ui";
import { MUSCLE_GROUPS } from "../data/exercises";
import { AuthError, confirmSignUp, requestPasswordReset, resendCode, resetPassword, signIn, signUp } from "../lib/auth";

type Mode = "signIn" | "signUp" | "confirm" | "forgot" | "reset";

const STRONG = /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;
const PASSWORD_RULE = "At least 8 characters, with upper and lower case, a number and a symbol.";
const TITLES = {
  signIn: "Sign in",
  signUp: "Create your account",
  confirm: "Check your email",
  forgot: "Reset your password",
  reset: "Choose a new password",
};
const BUTTONS = {
  signIn: "Sign in",
  signUp: "Create account",
  confirm: "Confirm email",
  forgot: "Email me a code",
  reset: "Change password",
};

const plates = MUSCLE_GROUPS.map((group, i) => ({ name: group, group, sets: 6 - i }));

export const Login = () => {
  const [mode, setMode] = useState<Mode>("signIn");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ email: "", password: "", name: "", gender: "", birthdate: "", code: "" });

  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    required: true,
    className: "field",
    onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [name]: e.target.value })),
  });

  const go = (next: Mode) => {
    setMode(next);
    setError("");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const email = form.email.trim().toLowerCase();
    if ((mode === "signUp" || mode === "reset") && !STRONG.test(form.password)) return setError(PASSWORD_RULE);
    setBusy(true);
    setError("");
    try {
      if (mode === "signIn") {
        await signIn(email, form.password);
        toast.dismiss();
      } else if (mode === "signUp") {
        await signUp({ ...form, email });
        go("confirm");
      } else if (mode === "forgot") {
        await requestPasswordReset(email);
        setForm((f) => ({ ...f, password: "", code: "" }));
        go("reset");
      } else if (mode === "reset") {
        await resetPassword(email, form.code.trim(), form.password);
        toast.success("Password changed. Sign in with the new one.");
        go("signIn");
      } else {
        await confirmSignUp(email, form.code.trim());
        toast.success("Email confirmed. Sign in to start.");
        go("signIn");
      }
    } catch (err) {
      // Closing the tab before typing the code used to lock people out for good.
      if (err instanceof AuthError && err.code === "UserNotConfirmedException") {
        go("confirm");
        resendCode(email).then(
          () => toast("We sent you a new code."),
          (e: Error) => setError(e.message),
        );
      } else {
        setError((err as Error).message);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto grid min-h-dvh max-w-5xl content-center gap-10 px-5 py-10 md:grid-cols-2 md:items-center md:gap-16">
      <div>
        <h1 className="plate-type text-5xl leading-none md:text-7xl">G Fitness</h1>
        <div className="mt-8">
          <Barbell plates={plates} />
        </div>
        <p className="mt-6 max-w-sm text-lg text-dust">
          Log a lift, load the bar. Every exercise adds a plate, and your progress adds up.
        </p>
      </div>

      <form onSubmit={submit} className="space-y-4">
        <h2 className="text-2xl font-bold">{TITLES[mode]}</h2>

        {mode === "forgot" ? (
          <Field label="Email" hint="We'll send a code to this address.">
            <input {...bind("email")} type="email" autoComplete="email" />
          </Field>
        ) : mode === "confirm" || mode === "reset" ? (
          <>
            <p className="text-dust">
              {mode === "reset"
                ? `If ${form.email} has an account, a code is on its way. Check spam too.`
                : `Enter the code we sent to ${form.email}.`}
            </p>
            <Field label="Confirmation code">
              <input {...bind("code")} inputMode="numeric" autoComplete="one-time-code" />
            </Field>
            {mode === "reset" && (
              <Field label="New password" hint={PASSWORD_RULE}>
                <input {...bind("password")} type="password" autoComplete="new-password" />
              </Field>
            )}
          </>
        ) : (
          <>
            {mode === "signUp" && (
              <>
                <Field label="Name">
                  <input {...bind("name")} autoComplete="name" />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Gender">
                    <select {...bind("gender")}>
                      <option value="">Select</option>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                      <option value="other">Other</option>
                    </select>
                  </Field>
                  <Field label="Date of birth">
                    <input {...bind("birthdate")} type="date" autoComplete="bday" />
                  </Field>
                </div>
              </>
            )}
            <Field label="Email">
              <input {...bind("email")} type="email" autoComplete="email" />
            </Field>
            <Field label="Password" hint={mode === "signUp" ? PASSWORD_RULE : undefined}>
              <input
                {...bind("password")}
                type="password"
                autoComplete={mode === "signUp" ? "new-password" : "current-password"}
              />
            </Field>
          </>
        )}

        {error && <p role="alert" className="text-bad">{error}</p>}

        <Button type="submit" variant="primary" disabled={busy} className="w-full">
          {busy ? "One moment…" : BUTTONS[mode]}
        </Button>
        {mode === "confirm" && (
          <Button
            variant="ghost"
            className="w-full"
            onClick={() =>
              resendCode(form.email.trim().toLowerCase()).then(
                () => toast.success("New code sent"),
                (e: Error) => setError(e.message),
              )
            }
          >
            Send a new code
          </Button>
        )}
        {mode === "signIn" && (
          <Button variant="ghost" className="w-full" onClick={() => go("forgot")}>
            Forgot password?
          </Button>
        )}
        {mode === "reset" && (
          <Button variant="ghost" className="w-full" onClick={() => go("forgot")}>
            Send a new code
          </Button>
        )}
        <Button variant="ghost" className="w-full" onClick={() => go(mode === "signIn" ? "signUp" : "signIn")}>
          {mode === "signIn" ? "Create an account" : "Back to sign in"}
        </Button>
      </form>
    </main>
  );
};
