import type { Child } from "../../api/types";

const SIZES = { sm: "size-8 text-sm", md: "size-10 text-base", lg: "size-14 text-xl" } as const;

/** Decorative: always show the child's name as text next to it. */
export function Avatar({ child, size = "md" }: { child: Pick<Child, "name" | "avatarColor">; size?: keyof typeof SIZES }) {
  const initials = child.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={`inline-grid shrink-0 place-items-center rounded-full font-bold text-white ${SIZES[size]}`}
      style={{ backgroundColor: child.avatarColor }}
    >
      {initials || "?"}
    </span>
  );
}
