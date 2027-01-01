import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { groupColor } from "../lib/groups";

const VARIANTS = {
  primary: "bg-chalk text-floor hover:bg-white",
  quiet: "bg-raised text-chalk hover:bg-edge",
  ghost: "text-dust hover:bg-raised hover:text-chalk",
  danger: "bg-raised text-bad hover:bg-edge",
};

export const Button = ({
  variant = "quiet",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS }) => (
  <button
    type="button"
    className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] px-4 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${VARIANTS[variant]} ${className}`}
    {...props}
  />
);

export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block">
    <span className="mb-1.5 block text-sm font-medium text-dust">{label}</span>
    {children}
    {hint && <span className="mt-1.5 block text-sm text-dust">{hint}</span>}
  </label>
);

export const GroupDot = ({ group }: { group: string }) => (
  <span
    aria-hidden
    className="inline-block h-4 w-1.5 shrink-0 rounded-[2px]"
    style={{ background: groupColor(group) }}
  />
);

export const Choice = <T extends string | boolean>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) => (
  <fieldset>
    <legend className="mb-1.5 text-sm font-medium text-dust">{label}</legend>
    <div className="flex rounded-[10px] bg-floor p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-[7px] px-2 text-sm font-semibold ${
            o.value === value ? "bg-raised text-chalk" : "text-dust hover:text-chalk"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  </fieldset>
);

/** Native dialog: focus trapping, Escape and the backdrop come with it. */
export const Dialog = ({
  title,
  onClose,
  children,
  sheet = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  sheet?: boolean;
}) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className={`w-full max-w-lg bg-mat p-0 text-chalk ${
        sheet
          ? "mx-auto mt-auto mb-0 h-[85dvh] max-h-none rounded-t-3xl sm:my-auto sm:h-[70dvh] sm:rounded-3xl"
          : "m-auto w-[calc(100%-2rem)] rounded-2xl"
      }`}
    >
      {children}
    </dialog>
  );
};

export const Message = ({ title, body, action }: { title: string; body: string; action?: ReactNode }) => (
  <div className="py-16">
    <h2 className="plate-type text-2xl">{title}</h2>
    <p className="mt-2 max-w-prose text-dust">{body}</p>
    {action && <div className="mt-6">{action}</div>}
  </div>
);

export const Trend = ({ value }: { value: number | null }) => {
  if (value === null || !Number.isFinite(value)) return null;
  const rounded = Math.round(value);
  if (rounded === 0) return <span className="text-sm text-dust">no change</span>;
  return (
    <span className={`text-sm font-semibold whitespace-nowrap ${rounded > 0 ? "text-good" : "text-bad"}`}>
      {rounded > 0 ? "up" : "down"} {Math.abs(rounded)}%
    </span>
  );
};
