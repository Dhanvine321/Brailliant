// Braille reference. Each cell has 6 dots: 1-2-3 down the left column, 4-5-6 down the right.

export const BRAILLE: Record<string, number[]> = {
  A: [1], B: [1, 2], C: [1, 4], D: [1, 4, 5], E: [1, 5], F: [1, 2, 4], G: [1, 2, 4, 5],
  H: [1, 2, 5], I: [2, 4], J: [2, 4, 5], K: [1, 3], L: [1, 2, 3], M: [1, 3, 4],
  N: [1, 3, 4, 5], O: [1, 3, 5], P: [1, 2, 3, 4], Q: [1, 2, 3, 4, 5], R: [1, 2, 3, 5],
  S: [2, 3, 4], T: [2, 3, 4, 5], U: [1, 3, 6], V: [1, 2, 3, 6], W: [2, 4, 5, 6],
  X: [1, 3, 4, 6], Y: [1, 3, 4, 5, 6], Z: [1, 3, 5, 6],
};

export const ALPHABET = Object.keys(BRAILLE);

export function dotsFor(letter: string): number[] {
  return BRAILLE[letter.toUpperCase()] ?? [];
}

/** "1-4-5" */
export function formatDots(dots: number[]): string {
  return dots.join("-");
}

/** "dot 1" or "dots 1, 4 and 5" */
export function dotsPhrase(dots: number[]): string {
  if (dots.length === 0) return "no dots";
  if (dots.length === 1) return `dot ${dots[0]}`;
  return `dots ${dots.slice(0, -1).join(", ")} and ${dots[dots.length - 1]}`;
}

/** Accessible label for a braille cell: "Letter D, dots 1, 4, 5" */
export function cellLabel(letter: string): string {
  const dots = dotsFor(letter);
  if (dots.length === 0) return `Unknown letter ${letter}`;
  return `Letter ${letter.toUpperCase()}, ${dots.length === 1 ? "dot" : "dots"} ${dots.join(", ")}`;
}

/** Dots that are raised in one cell but not the other. */
export function diffDots(a: string, b: string): number[] {
  const da = new Set(dotsFor(a));
  const db = new Set(dotsFor(b));
  const out: number[] = [];
  for (let d = 1; d <= 6; d++) if (da.has(d) !== db.has(d)) out.push(d);
  return out;
}

/** Flip a cell left to right: 1↔4, 2↔5, 3↔6. */
export function mirrorDots(dots: number[]): number[] {
  return dots.map((d) => (d <= 3 ? d + 3 : d - 3)).sort((x, y) => x - y);
}

export function areMirrorImages(a: string, b: string): boolean {
  if (a === b) return false;
  const mirrored = mirrorDots(dotsFor(a));
  const other = dotsFor(b);
  return mirrored.length === other.length && mirrored.every((d, i) => d === other[i]);
}

/** One short sentence on why two letters are easy to mix up. */
export function describeDifference(expected: string, placed: string): string {
  const e = expected.toUpperCase();
  const p = placed.toUpperCase();
  const de = dotsFor(e);
  const dp = dotsFor(p);
  if (areMirrorImages(e, p)) {
    return `${e} and ${p} are mirror images: ${e} is dots ${formatDots(de)}, ${p} is dots ${formatDots(dp)}.`;
  }
  const extra = dp.filter((d) => !de.includes(d));
  const missing = de.filter((d) => !dp.includes(d));
  if (extra.length === 1 && missing.length === 0) {
    return `${p} has one extra dot, dot ${extra[0]}. ${e} is dots ${formatDots(de)}.`;
  }
  if (missing.length === 1 && extra.length === 0) {
    return `${p} is missing dot ${missing[0]}. ${e} is dots ${formatDots(de)}.`;
  }
  return `${e} is dots ${formatDots(de)}. ${p} is dots ${formatDots(dp)}.`;
}
