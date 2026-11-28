import { cellLabel, dotsFor } from "../lib/braille";

type Size = "xs" | "sm" | "md" | "lg" | "xl";

const SIZES: Record<Size, string> = {
  xs: "h-[21px] w-[14px]",
  sm: "h-[30px] w-[20px]",
  md: "h-[48px] w-[32px]",
  lg: "h-[84px] w-[56px]",
  xl: "h-[120px] w-[80px]",
};

// Dot centres in a 40 x 60 box: 1-2-3 down the left column, 4-5-6 down the right.
const POSITIONS: Record<number, [number, number]> = {
  1: [11, 11],
  2: [11, 30],
  3: [11, 49],
  4: [29, 11],
  5: [29, 30],
  6: [29, 49],
};

export type BrailleCellProps = {
  letter: string;
  size?: Size;
  /** Dots that differ in a confusion pair. Raised ones are filled in the accent colour, absent ones get a dashed ring. */
  highlightDots?: number[];
  /** Faded look, e.g. for letters with no tile yet. */
  muted?: boolean;
  /** White dots, for dark backgrounds. */
  inverse?: boolean;
  /** Hide from screen readers when a parent element already says the letter and its dots. */
  decorative?: boolean;
  className?: string;
};

/** One braille cell as SVG. Raised dots are filled, absent dots are faint outlines. */
export function BrailleCell({
  letter,
  size = "md",
  highlightDots = [],
  muted = false,
  inverse = false,
  decorative = false,
  className = "",
}: BrailleCellProps) {
  const raised = new Set(dotsFor(letter));
  const highlighted = new Set(highlightDots);
  const ink = inverse ? "#ffffff" : muted ? "#64748b" : "#0f172a";
  const faint = inverse ? "rgb(255 255 255 / 0.45)" : muted ? "#cbd5e1" : "#94a3b8";
  const accent = "var(--color-accent-600)";

  let label = cellLabel(letter);
  if (highlightDots.length > 0) {
    label += `. Highlighted: ${highlightDots.length === 1 ? "dot" : "dots"} ${highlightDots.join(", ")}`;
  }

  return (
    <svg
      viewBox="0 0 40 60"
      className={`${SIZES[size]} shrink-0 ${className}`}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative || undefined}
      focusable="false"
    >
      {[1, 2, 3, 4, 5, 6].map((dot) => {
        const [cx, cy] = POSITIONS[dot];
        const isRaised = raised.has(dot);
        const isHighlighted = highlighted.has(dot);
        if (isRaised) {
          return (
            <g key={dot}>
              {isHighlighted && <circle cx={cx} cy={cy} r={9.5} fill="none" stroke={accent} strokeWidth={2.5} />}
              <circle cx={cx} cy={cy} r={6.5} fill={isHighlighted ? accent : ink} />
            </g>
          );
        }
        return (
          <circle
            key={dot}
            cx={cx}
            cy={cy}
            r={isHighlighted ? 7.5 : 5.75}
            fill="none"
            stroke={isHighlighted ? accent : faint}
            strokeWidth={isHighlighted ? 2.5 : 1.5}
            strokeDasharray={isHighlighted ? "3.2 2.4" : undefined}
          />
        );
      })}
    </svg>
  );
}
