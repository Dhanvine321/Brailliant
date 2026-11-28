import { useState } from "react";
import { Dumbbell, X } from "lucide-react";
import { describeDifference, diffDots } from "../../lib/braille";
import { MODE_LABELS } from "../../lib/session";
import { BrailleCell } from "../BrailleCell";
import { Button } from "../ui/Button";
import { errorMessage } from "../../hooks/useAsync";

/** Shown after "Practise this pair" on the Overview: a ready-made plan the parent can review and save. */
export function PracticePairBanner({
  a,
  b,
  suggestedWords,
  onSave,
  onDismiss,
}: {
  a: string;
  b: string;
  suggestedWords: string[];
  onSave: (name: string, words: string[]) => Promise<void>;
  onDismiss: () => void;
}) {
  const [words, setWords] = useState(suggestedWords);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const name = `${a} or ${b}?`;
  const diff = diffDots(a, b);

  async function save() {
    setBusy(true);
    setError(null);
    try {
      await onSave(name, words);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="practice-plan-heading" className="rounded-2xl border-2 border-accent-300 bg-accent-50 p-6">
      <div className="flex flex-wrap items-start gap-6">
        <div className="flex items-end gap-3">
          <BrailleCell letter={a} size="lg" highlightDots={diff} />
          <BrailleCell letter={b} size="lg" highlightDots={diff} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="practice-plan-heading" className="flex items-center gap-2 text-xl font-bold text-accent-900">
            <Dumbbell className="size-5" aria-hidden />
            Practice plan for {a} and {b}
          </h2>
          <p className="mt-1 text-slate-800">{describeDifference(a, b)}</p>
          <p className="mt-3 text-slate-800">
            Saving will add a word list called <span className="font-bold">“{name}”</span>, make it the active list, and set
            the default mode to <span className="font-bold">{MODE_LABELS.letter_drill}</span>. Remove any words you don't want
            first.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2" aria-label="Suggested words">
            {words.map((w) => (
              <li key={w} className="flex items-center gap-1 rounded-full border border-slate-300 bg-white py-1 pr-1 pl-3 font-bold tracking-wide">
                {w}
                <button
                  type="button"
                  onClick={() => setWords((ws) => ws.filter((x) => x !== w))}
                  aria-label={`Remove ${w}`}
                  className="grid size-7 place-items-center rounded-full text-slate-600 hover:bg-slate-200"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="primary" onClick={save} loading={busy} disabled={words.length === 0}>
              Save practice plan
            </Button>
            <Button variant="ghost" onClick={onDismiss}>
              Not now
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-2 font-bold text-red-700">
              Not saved: {error}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
