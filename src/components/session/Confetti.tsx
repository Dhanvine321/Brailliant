import { useMemo } from "react";

const COLORS = ["#6366f1", "#f59e0b", "#14b8a6", "#f43f5e", "#0ea5e9", "#84cc16"];

/** A small, one-off confetti burst. Hidden for people who prefer reduced motion (see index.css). */
export function Confetti({ pieces = 36 }: { pieces?: number }) {
  const bits = useMemo(
    () =>
      Array.from({ length: pieces }, (_, i) => {
        const angle = (Math.PI * 2 * i) / pieces + Math.random() * 0.4;
        const distance = 140 + Math.random() * 220;
        return {
          left: 50 + (Math.random() - 0.5) * 30,
          color: COLORS[i % COLORS.length],
          dx: Math.cos(angle) * distance,
          dy: Math.sin(angle) * distance * 0.6 + 120,
          rot: (Math.random() - 0.5) * 720,
          delay: Math.random() * 120,
        };
      }),
    [pieces],
  );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-visible" aria-hidden>
      {bits.map((b, i) => (
        <span
          key={i}
          className="confetti-piece"
          style={
            {
              left: `${b.left}%`,
              top: "35%",
              backgroundColor: b.color,
              animationDelay: `${b.delay}ms`,
              "--dx": `${b.dx}px`,
              "--dy": `${b.dy}px`,
              "--rot": `${b.rot}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
