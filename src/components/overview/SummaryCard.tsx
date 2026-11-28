import { Sparkles } from "lucide-react";
import { api } from "../../api/client";
import type { Child } from "../../api/types";
import { useAsync } from "../../hooks/useAsync";
import { BrailleCell } from "../BrailleCell";
import { ErrorState, LoadingState } from "../ui/States";
import { dotsFor, formatDots } from "../../lib/braille";
import { relativeTime } from "../../lib/dates";

export function SummaryCard({ child }: { child: Child }) {
  const summary = useAsync(() => api.getParentSummary(child.id), [child.id]);

  return (
    <section
      aria-labelledby="summary-heading"
      className="rounded-2xl border border-accent-100 bg-gradient-to-br from-accent-50 to-white p-6 shadow-[0_1px_2px_rgb(15_23_42/0.04)]"
    >
      <div className="flex items-center gap-2 text-accent-800">
        <Sparkles className="size-5" aria-hidden />
        <h2 id="summary-heading" className="text-xl font-bold">
          This week's summary
        </h2>
      </div>

      {summary.status === "loading" && <LoadingState label="Loading summary…" className="py-6" />}
      {summary.status === "error" && (
        <ErrorState className="mt-4" title="The summary didn't load" message={summary.error.message} onRetry={summary.reload} />
      )}
      {summary.status === "success" && !summary.data && (
        <p className="mt-3 max-w-3xl text-lg text-slate-700">
          No summary yet. After {child.name} has practised a few times, the tutor will write a short note here about what's
          going well and what to practise next.
        </p>
      )}
      {summary.status === "success" && summary.data && (
        <div className="mt-3 flex flex-wrap items-start gap-x-10 gap-y-5">
          <div className="min-w-0 max-w-3xl flex-1 basis-[28rem]">
            <p className="text-lg leading-relaxed text-slate-800">{summary.data.text}</p>
            <p className="mt-3 text-sm text-slate-600">
              Written by the Braille Blocks tutor from recent practice · updated {relativeTime(summary.data.generatedAt)}
            </p>
          </div>
          {summary.data.focusLetters.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-700">Focus letters</h3>
              <ul className="mt-2 flex gap-3">
                {summary.data.focusLetters.map((letter) => (
                  <li key={letter} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                    <BrailleCell letter={letter} size="md" />
                    <span className="leading-tight">
                      <span className="block text-2xl font-bold text-slate-900" aria-hidden>
                        {letter}
                      </span>
                      <span className="block text-sm text-slate-600" aria-hidden>
                        dots {formatDots(dotsFor(letter))}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
