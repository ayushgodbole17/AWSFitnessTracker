const COLORS: Record<string, string> = {
  Chest: "var(--color-chest)",
  Back: "var(--color-back)",
  Legs: "var(--color-legs)",
  Shoulders: "var(--color-shoulders)",
  Arms: "var(--color-arms)",
  Abs: "var(--color-abs)",
  Cardio: "var(--color-cardio)",
};

export const groupColor = (group: string) => COLORS[group] ?? "var(--color-dust)";
