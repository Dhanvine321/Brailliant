import type { ReactNode } from "react";
import { BookCheck, Clock, Flame, Target, TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { DailyProgress } from "../../api/types";
import { computeKpis, percent } from "../../lib/stats";

function Kpi({ icon, label, value, detail }: { icon: ReactNode; label: string; value: ReactNode; detail: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42/0.04)]">
      <dt className="flex items-center gap-2 font-bold text-slate-700">
        <span className="text-accent-700" aria-hidden>
          {icon}
        </span>
        {label}
      </dt>
      <dd className="mt-2 text-4xl font-bold tracking-tight text-slate-900">{value}</dd>
      <dd className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">{detail}</dd>
    </div>
  );
}

export function KpiRow({ progress }: { progress: DailyProgress[] }) {
  const k = computeKpis(progress);
  const change = k.accuracyChange;

  return (
    <section aria-labelledby="kpi-heading">
      <h2 id="kpi-heading" className="sr-only">
        Key numbers
      </h2>
      <dl className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi
          icon={<Clock className="size-5" />}
          label="Practice this week"
          value={
            <>
              {k.minutesThisWeek}
              <span className="ml-1 text-xl font-bold text-slate-600">min</span>
            </>
          }
          detail={`Across ${k.sessionsThisWeek} ${k.sessionsThisWeek === 1 ? "day" : "days"} in the last 7`}
        />
        <Kpi
          icon={<Target className="size-5" />}
          label="Overall accuracy"
          value={percent(k.accuracyThisWeek)}
          detail={
            change == null ? (
              "Last 7 days"
            ) : (
              <>
                {change > 0 ? (
                  <TrendingUp className="size-4 text-green-700" aria-hidden />
                ) : change < 0 ? (
                  <TrendingDown className="size-4 text-red-700" aria-hidden />
                ) : (
                  <Minus className="size-4" aria-hidden />
                )}
                {change === 0
                  ? "Same as the week before"
                  : `${change > 0 ? "Up" : "Down"} ${Math.abs(change)} ${Math.abs(change) === 1 ? "point" : "points"} on the week before`}
              </>
            )
          }
        />
        <Kpi
          icon={<BookCheck className="size-5" />}
          label="Words mastered"
          value={k.wordsMastered}
          detail={`${k.wordsThisWeek} new this week`}
        />
        <Kpi
          icon={<Flame className="size-5" />}
          label="Current streak"
          value={
            <>
              {k.streak}
              <span className="ml-1 text-xl font-bold text-slate-600">{k.streak === 1 ? "day" : "days"}</span>
            </>
          }
          detail={`Best in the last ${progress.length} days: ${k.bestStreak}`}
        />
      </dl>
    </section>
  );
}
