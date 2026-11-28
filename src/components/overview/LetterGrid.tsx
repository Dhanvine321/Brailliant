import { useState } from "react";
import type { ConfusionPair, LetterStat } from "../../api/types";
import { useTrayConfig } from "../../context/TrayConfigContext";
import { ALPHABET, dotsFor } from "../../lib/braille";
import { accuracyHue, accuracyOf, BAND_INFO, bandFor, percent, type Band } from "../../lib/stats";
import { BrailleCell } from "../BrailleCell";
import { Card } from "../ui/Card";
import { ErrorState, LoadingState } from "../ui/States";
import type { AsyncState } from "../../hooks/useAsync";
import { LetterDetailPanel } from "./LetterDetailPanel";

const LEGEND: Band[] = ["needs_practice", "getting_there", "confident", "not_practised", "no_tile"];

function tileStyle(band: Band, accuracy: number | null) {
  if (band === "no_tile") return { className: "border-dashed border-slate-300 bg-slate-50", style: {} };
  if (accuracy == null) return { className: "border-slate-300 bg-white", style: {} };
  const hue = accuracyHue(accuracy);
  return {
    className: "",
    style: {
      backgroundColor: `hsl(${hue} 80% 96%)`,
      borderColor: `hsl(${hue} 55% 62%)`,
      boxShadow: `inset 0 4px 0 hsl(${hue} 65% 40%)`,
    },
  };
}

export function LetterGrid({
  stats,
  confusions,
  onRetry,
}: {
  stats: AsyncState<LetterStat[]>;
  confusions: ConfusionPair[] | undefined;
  onRetry: () => void;
}) {
  const { availableLetters } = useTrayConfig();
  const [openLetter, setOpenLetter] = useState<string | null>(null);

  return (
    <Card
      title="Letter accuracy"
      description="How often each letter is placed correctly. Choose a letter for details."
    >
      {stats.status === "loading" && <LoadingState label="Loading letter accuracy…" />}
      {stats.status === "error" && (
        <ErrorState title="Letter accuracy didn't load" message={stats.error.message} onRetry={onRetry} />
      )}
      {stats.status === "success" && (
        <>
          <ul className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-700" aria-label="Key">
            {LEGEND.map((band) => {
              const { icon: Icon, label, range } = BAND_INFO[band];
              return (
                <li key={band} className="flex items-center gap-1.5">
                  <Icon className="size-4" aria-hidden />
                  <span className="font-bold">{label}</span>
                  {range && <span>({range})</span>}
                </li>
              );
            })}
          </ul>

          <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.25rem,1fr))] gap-3">
            {ALPHABET.map((letter) => {
              const stat = stats.data.find((s) => s.letter === letter);
              const hasTile = availableLetters.includes(letter);
              const accuracy = hasTile ? accuracyOf(stat) : null;
              const band = bandFor(accuracy, hasTile);
              const { icon: Icon, label } = BAND_INFO[band];
              const look = tileStyle(band, accuracy);
              const dots = dotsFor(letter).join(", ");
              const a11yLabel =
                `${letter}, dots ${dots}. ` +
                (accuracy != null ? `${percent(accuracy)} correct, ${label}. ${stat!.attempts} attempts.` : `${label}.`);
              return (
                <li key={letter}>
                  <button
                    type="button"
                    onClick={() => setOpenLetter(letter)}
                    aria-label={a11yLabel}
                    aria-haspopup="dialog"
                    className={`flex h-full w-full flex-col rounded-xl border px-3 pt-3.5 pb-2.5 text-left transition-transform hover:-translate-y-0.5 hover:shadow-md ${look.className}`}
                    style={look.style}
                  >
                    <span className="flex items-start justify-between">
                      <span className={`text-3xl leading-none font-bold ${hasTile ? "text-slate-900" : "text-slate-600"}`}>
                        {letter}
                      </span>
                      <BrailleCell letter={letter} size="sm" muted={!hasTile} decorative />
                    </span>
                    <span className={`mt-2 text-xl font-bold tabular-nums ${accuracy == null ? "text-slate-600" : "text-slate-900"}`}>
                      {accuracy == null ? "–" : percent(accuracy)}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-[0.8125rem] leading-tight text-slate-700">
                      <Icon className="size-3.5 shrink-0" aria-hidden />
                      {label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          <LetterDetailPanel
            letter={openLetter}
            stat={stats.data.find((s) => s.letter === openLetter)}
            hasTile={openLetter != null && availableLetters.includes(openLetter)}
            confusions={confusions}
            onClose={() => setOpenLetter(null)}
          />
        </>
      )}
    </Card>
  );
}
