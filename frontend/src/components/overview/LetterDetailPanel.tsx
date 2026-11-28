import type { ConfusionPair, LetterStat } from "../../api/types";
import { dotsFor, dotsPhrase, describeDifference } from "../../lib/braille";
import { accuracyOf, BAND_INFO, bandFor, percent } from "../../lib/stats";
import { formatLongDate, relativeDay } from "../../lib/dates";
import { capitalize } from "../../lib/text";
import { BrailleCell } from "../BrailleCell";
import { Drawer } from "../ui/Dialog";

export function LetterDetailPanel({
  letter,
  stat,
  hasTile,
  confusions,
  onClose,
}: {
  letter: string | null;
  stat: LetterStat | undefined;
  hasTile: boolean;
  confusions: ConfusionPair[] | undefined;
  onClose: () => void;
}) {
  const accuracy = hasTile ? accuracyOf(stat) : null;
  const band = bandFor(accuracy, hasTile);
  const { icon: Icon, label } = BAND_INFO[band];
  const mixups = letter
    ? (confusions ?? [])
        .filter((c) => c.expected === letter || c.placed === letter)
        .sort((a, b) => b.count - a.count)
        .slice(0, 4)
    : [];

  return (
    <Drawer open={letter != null} onClose={onClose} title={letter ? `Letter ${letter}` : ""}>
      {letter && (
        <div className="space-y-6">
          <div className="flex items-center gap-6 rounded-2xl bg-slate-50 p-5">
            <BrailleCell letter={letter} size="lg" muted={!hasTile} />
            <div>
              <p className="text-5xl font-bold text-slate-900" aria-hidden>
                {letter}
              </p>
              <p className="mt-1 text-lg text-slate-700">{capitalize(dotsPhrase(dotsFor(letter)))}</p>
              <p className="mt-2 flex items-center gap-1.5 font-bold text-slate-800">
                <Icon className="size-5" aria-hidden />
                {label}
              </p>
            </div>
          </div>

          {!hasTile ? (
            <p className="text-lg text-slate-700">
              There's no {letter} tile in the tray yet. Once one is added, {letter} will show up in practice and its
              progress will appear here.
            </p>
          ) : (
            <dl className="grid grid-cols-2 gap-3">
              {[
                ["Accuracy", percent(accuracy)],
                ["Attempts", String(stat?.attempts ?? 0)],
                ["Correct", String(stat?.correct ?? 0)],
                [
                  "Last practised",
                  stat?.lastPracticed ? capitalize(relativeDay(stat.lastPracticed)) : "Not yet",
                ],
              ].map(([term, value]) => (
                <div key={term} className="rounded-xl border border-slate-200 p-4">
                  <dt className="text-sm font-bold text-slate-600">{term}</dt>
                  <dd className="mt-1 text-2xl font-bold text-slate-900">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {hasTile && stat?.lastPracticed && (
            <p className="-mt-3 text-sm text-slate-600">Last practised on {formatLongDate(stat.lastPracticed)}.</p>
          )}

          {mixups.length > 0 && (
            <section aria-labelledby="mixups-heading">
              <h3 id="mixups-heading" className="text-lg font-bold text-slate-900">
                Often mixed up with
              </h3>
              <ul className="mt-3 space-y-3">
                {mixups.map((c) => {
                  const other = c.expected === letter ? c.placed : c.expected;
                  return (
                    <li key={`${c.expected}-${c.placed}`} className="rounded-xl border border-slate-200 p-4">
                      <p className="font-bold text-slate-900">
                        Placed {c.placed} when asked for {c.expected}: {c.count} {c.count === 1 ? "time" : "times"}
                      </p>
                      <p className="mt-1 text-slate-700">{describeDifference(letter, other)}</p>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </Drawer>
  );
}
