import type { DailyProgress, LetterStat } from "../api/types";
import { AlertTriangle, CheckCircle2, CircleDashed, TrendingUp, Ban, type LucideIcon } from "lucide-react";

export type Band = "needs_practice" | "getting_there" | "confident" | "not_practised" | "no_tile";

export const BAND_INFO: Record<Band, { label: string; icon: LucideIcon; range?: string }> = {
  needs_practice: { label: "Needs practice", icon: AlertTriangle, range: "below 60%" },
  getting_there: { label: "Getting there", icon: TrendingUp, range: "60 to 84%" },
  confident: { label: "Confident", icon: CheckCircle2, range: "85% and up" },
  not_practised: { label: "Not practised yet", icon: CircleDashed },
  no_tile: { label: "No tile yet", icon: Ban },
};

export function accuracyOf(stat: Pick<LetterStat, "attempts" | "correct"> | undefined): number | null {
  if (!stat || stat.attempts === 0) return null;
  return stat.correct / stat.attempts;
}

export function bandFor(accuracy: number | null, hasTile: boolean): Band {
  if (!hasTile) return "no_tile";
  if (accuracy == null) return "not_practised";
  if (accuracy < 0.6) return "needs_practice";
  if (accuracy < 0.85) return "getting_there";
  return "confident";
}

/** Red → amber → green hue for an accuracy (0..1). 40% or less is fully red, 95% or more fully green. */
export function accuracyHue(accuracy: number): number {
  const t = Math.min(1, Math.max(0, (accuracy - 0.4) / 0.55));
  return Math.round(t * 130);
}

export function percent(value: number | null, digits = 0): string {
  if (value == null || Number.isNaN(value)) return "–";
  return `${(value * 100).toFixed(digits)}%`;
}

export type Kpis = {
  minutesThisWeek: number;
  sessionsThisWeek: number;
  accuracyThisWeek: number | null;
  accuracyChange: number | null; // percentage points vs the 7 days before
  wordsMastered: number;
  wordsThisWeek: number;
  streak: number;
  bestStreak: number;
};

function weightedAccuracy(days: DailyProgress[]): number | null {
  const practised = days.filter((d) => d.minutesPracticed > 0);
  const minutes = practised.reduce((s, d) => s + d.minutesPracticed, 0);
  if (minutes === 0) return null;
  return practised.reduce((s, d) => s + d.accuracy * d.minutesPracticed, 0) / minutes;
}

/** `progress` is oldest first and ends today. */
export function computeKpis(progress: DailyProgress[]): Kpis {
  const week = progress.slice(-7);
  const prevWeek = progress.slice(-14, -7);
  const accuracyThisWeek = weightedAccuracy(week);
  const accuracyPrev = weightedAccuracy(prevWeek);

  // Streak: consecutive practice days ending today (or yesterday, if today hasn't happened yet).
  let streak = 0;
  let i = progress.length - 1;
  if (i >= 0 && progress[i].minutesPracticed === 0) i--;
  for (; i >= 0 && progress[i].minutesPracticed > 0; i--) streak++;

  let bestStreak = 0;
  let run = 0;
  for (const d of progress) {
    run = d.minutesPracticed > 0 ? run + 1 : 0;
    bestStreak = Math.max(bestStreak, run);
  }

  return {
    minutesThisWeek: week.reduce((s, d) => s + d.minutesPracticed, 0),
    sessionsThisWeek: week.filter((d) => d.minutesPracticed > 0).length,
    accuracyThisWeek,
    accuracyChange:
      accuracyThisWeek != null && accuracyPrev != null ? Math.round((accuracyThisWeek - accuracyPrev) * 100) : null,
    wordsMastered: progress.reduce((s, d) => s + d.wordsMastered, 0),
    wordsThisWeek: week.reduce((s, d) => s + d.wordsMastered, 0),
    streak,
    bestStreak,
  };
}
