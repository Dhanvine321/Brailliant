import { useNavigate } from "react-router-dom";
import { Dumbbell, PartyPopper } from "lucide-react";
import type { ConfusionPair } from "../../api/types";
import type { AsyncState } from "../../hooks/useAsync";
import { describeDifference, diffDots } from "../../lib/braille";
import { BrailleCell } from "../BrailleCell";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { EmptyState, ErrorState, LoadingState } from "../ui/States";

export function ConfusionPairs({
  childId,
  childName,
  confusions,
  onRetry,
}: {
  childId: string;
  childName: string;
  confusions: AsyncState<ConfusionPair[]>;
  onRetry: () => void;
}) {
  const navigate = useNavigate();
  const top = confusions.status === "success" ? confusions.data.slice(0, 5) : [];
  const max = top[0]?.count ?? 1;

  return (
    <Card
      title="Letters that get mixed up"
      description="The most common swaps. Highlighted dots are the ones that differ."
    >
      {confusions.status === "loading" && <LoadingState label="Loading mix-ups…" />}
      {confusions.status === "error" && (
        <ErrorState title="Mix-ups didn't load" message={confusions.error.message} onRetry={onRetry} />
      )}
      {confusions.status === "success" && top.length === 0 && (
        <EmptyState icon={<PartyPopper className="size-10" />} title="No mix-ups recorded yet">
          When {childName} places the wrong tile, the pairs that get confused most will show up here.
        </EmptyState>
      )}
      {top.length > 0 && (
        <ol className="space-y-3">
          {top.map((pair, index) => {
            const diff = diffDots(pair.expected, pair.placed);
            return (
              <li
                key={`${pair.expected}-${pair.placed}`}
                className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-slate-200 p-4"
              >
                <span className="sr-only">Number {index + 1}: </span>
                <div className="flex items-end gap-3">
                  <figure className="flex flex-col items-center gap-1">
                    <BrailleCell letter={pair.expected} size="md" highlightDots={diff} />
                    <figcaption className="text-center text-sm leading-tight text-slate-600">
                      <span className="block text-lg font-bold text-slate-900">{pair.expected}</span>
                      asked
                    </figcaption>
                  </figure>
                  <span className="pb-9 text-lg font-bold text-slate-600" aria-hidden>
                    vs
                  </span>
                  <figure className="flex flex-col items-center gap-1">
                    <BrailleCell letter={pair.placed} size="md" highlightDots={diff} />
                    <figcaption className="text-center text-sm leading-tight text-slate-600">
                      <span className="block text-lg font-bold text-slate-900">{pair.placed}</span>
                      placed
                    </figcaption>
                  </figure>
                </div>

                <div className="min-w-[14rem] flex-1">
                  <p className="text-lg font-bold text-slate-900">
                    Placed {pair.placed} when asked for {pair.expected} — {pair.count}{" "}
                    {pair.count === 1 ? "time" : "times"}
                  </p>
                  <p className="mt-0.5 text-slate-700">{describeDifference(pair.expected, pair.placed)}</p>
                  <div className="mt-2 h-1.5 w-full max-w-xs rounded-full bg-slate-100" aria-hidden>
                    <div className="h-full rounded-full bg-accent-500" style={{ width: `${(pair.count / max) * 100}%` }} />
                  </div>
                </div>

                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Dumbbell className="size-4" aria-hidden />}
                  onClick={() => navigate(`/child/${childId}/settings?practice=${pair.expected}-${pair.placed}`)}
                  aria-label={`Practise this pair: ${pair.expected} and ${pair.placed}`}
                >
                  Practise this pair
                </Button>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
