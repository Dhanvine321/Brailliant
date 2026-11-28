/** Braille Blocks mark: the letter B (dots 1 and 2) in a rounded tile. Decorative. */
export function Logo({ className = "size-10" }: { className?: string }) {
  const dots = [
    { cx: 12, cy: 10, on: true },
    { cx: 12, cy: 20, on: true },
    { cx: 12, cy: 30, on: false },
    { cx: 28, cy: 10, on: false },
    { cx: 28, cy: 20, on: false },
    { cx: 28, cy: 30, on: false },
  ];
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden focusable="false">
      <rect width="40" height="40" rx="10" fill="var(--color-accent-700)" />
      {dots.map((d) => (
        <circle key={`${d.cx}-${d.cy}`} cx={d.cx} cy={d.cy} r="4" fill="#fff" fillOpacity={d.on ? 1 : 0.3} />
      ))}
    </svg>
  );
}
