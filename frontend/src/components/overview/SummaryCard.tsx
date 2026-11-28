import { Sparkles } from "lucide-react";
import { api } from "../../api/client";
import type { Child } from "../../api/types";
import { useAsync } from "../../hooks/useAsync";
import { BrailleCell } from "../BrailleCell";
import { ErrorState, LoadingState } from "../ui/States";
import { dotsFor, formatDots } from "../../lib/braille";
import { relativeTime } from "../../lib/dates";

/** The Overview's opening: the tutor's note, with the letters to focus on as large braille cells. */
export function SummaryCard({ child }: { child: Child }) {
  const summary = useAsync(() => api.getParentSummary(child.id), [child.id]);

  return (
    <section aria-labelledby="summary-heading" className="rounded-3xl border border-accent-100 bg-accent-50 px-8 py-7">
      <h2 id="summary-heading" className="flex items-center gap-2 text-lg font-bold text-accent-800">
        <Sparkles className="size-5" aria-hidden />
        This week's summary
      </h2>

      {summary.status === "loading" && <LoadingState label="Loading summary…" className="py-6" />}
      {summary.status === "error" && (
        <ErrorState className="mt-4" title="The summary didn't load" message={summary.error.message} onRetry={summary.reload} />
      )}
      {summary.status === "success" && !summary.data && (
        <p className="mt-3 max-w-[65ch] text-xl leading-relaxed text-slate-800">
          No summary yet. After {child.name} has practised a few times, the tutor will write a short note here about what's
          going well and what to practise next.
        </p>
      )}
      {summary.status === "success" && summary.data && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-12 gap-y-6">
          <div className="min-w-0 flex-1 basis-[30rem]">
            <p className="max-w-[65ch] text-xl leading-relaxed text-slate-900">{summary.data.text}</p>
            <p className="mt-3 text-sm text-slate-600">
              Written by the Braille Blocks tutor {relativeTime(summary.data.generatedAt)}, from recent practice.
            </p>
          </div>
          {summary.data.focusLetters.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-slate-700">Focus letters</h3>
              <ul className="mt-3 flex gap-4">
                {summary.data.focusLetters.map((letter) => (
                  <li key={letter} className="flex items-center gap-4 rounded-2xl bg-white px-5 py-4 ring-1 ring-accent-100">
                    <BrailleCell letter={letter} size="lg" />
                    <span className="leading-tight" aria-hidden>
                      <span className="block text-5xl font-bold text-slate-900">{letter}</span>
                      <span className="mt-1 block text-slate-600">dots {formatDots(dotsFor(letter))}</span>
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
