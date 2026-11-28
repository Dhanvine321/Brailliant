// Avatar colours. Each one keeps white initials above WCAG AA contrast (4.5:1).
export const AVATAR_COLORS = [
  { name: "Indigo", value: "#4338ca" },
  { name: "Teal", value: "#0f766e" },
  { name: "Rose", value: "#be123c" },
  { name: "Amber", value: "#b45309" },
  { name: "Violet", value: "#6d28d9" },
  { name: "Sky", value: "#0369a1" },
  { name: "Green", value: "#15803d" },
  { name: "Slate", value: "#475569" },
] as const;

export function avatarColorName(value: string): string {
  return AVATAR_COLORS.find((c) => c.value.toLowerCase() === value.toLowerCase())?.name ?? "Custom";
}
