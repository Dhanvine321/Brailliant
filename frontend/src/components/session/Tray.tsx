import { Check, CircleDashed, X } from "lucide-react";
import type { SessionEvent } from "../../api/types";
import { slotStates, type SlotState } from "../../lib/session";
import { BrailleCell } from "../BrailleCell";
import { dotsFor } from "../../lib/braille";

type ResultEvent = Extract<SessionEvent, { type: "result" }>;

const LOOK: Record<SlotState, string> = {
  empty: "border-dashed border-slate-300 bg-slate-50",
  unused: "border-dashed border-slate-200 bg-slate-50/60 opacity-60",
  filled: "border-slate-400 bg-white shadow-sm",
  right: "border-green-600 bg-green-50",
  wrong: "border-red-600 bg-red-50",
  missing: "border-dashed border-amber-600 bg-amber-50",
  extra: "border-red-600 bg-red-50",
};

const BADGE: Partial<Record<SlotState, { text: string; icon: typeof Check; className: string }>> = {
  right: { text: "Right", icon: Check, className: "bg-green-700 text-white" },
  wrong: { text: "Not quite", icon: X, className: "bg-red-700 text-white" },
  extra: { text: "Extra tile", icon: X, className: "bg-red-700 text-white" },
  missing: { text: "Missing", icon: CircleDashed, className: "bg-amber-700 text-white" },
};

function describeSlot(index: number, tile: string | null, state: SlotState, word: string | null): string {
  const where = `Slot ${index + 1}`;
  const what = tile ? `${tile}, dots ${dotsFor(tile).join(", ")}` : "empty";
  switch (state) {
    case "right":
      return `${where}: ${what}, right`;
    case "wrong":
      return `${where}: ${what}, not quite, ${word?.[index]} was needed`;
    case "missing":
      return `${where}: empty, ${word?.[index]} is missing`;
    case "extra":
      return `${where}: ${what}, extra tile`;
    case "unused":
      return `${where}: not needed for this word`;
    default:
      return `${where}: ${what}`;
  }
}

/** The physical tray, mirrored on screen. Big enough to read from a couple of metres away. */
export function Tray({
  slots,
  word,
  result,
}: {
  slots: (string | null)[];
  word: string | null;
  result: ResultEvent | null;
}) {
  const states = slotStates(slots, word, result);
  return (
    <ol className="grid gap-4" style={{ gridTemplateColumns: `repeat(${slots.length}, minmax(0, 1fr))` }} aria-label="Tray">
      {slots.map((tile, i) => {
        const state = states[i];
        const badge = BADGE[state];
        const anim =
          result && state === "right" && result.correct
            ? "animate-slot-pop"
            : result && (state === "wrong" || state === "extra")
              ? "animate-slot-shake"
              : "";
        return (
          <li
            key={`${i}-${result?.at ?? "live"}`}
            className={`relative flex h-52 flex-col items-center justify-center rounded-3xl border-[3px] transition-colors ${LOOK[state]} ${anim}`}
            style={anim === "animate-slot-pop" ? { animationDelay: `${i * 70}ms` } : undefined}
          >
            <span className="sr-only">{describeSlot(i, tile, state, word)}</span>
            <span className="absolute top-3 left-4 text-sm font-bold text-slate-600" aria-hidden>
              {i + 1}
            </span>
            {badge && (
              <span
                className={`absolute top-2.5 right-2.5 flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold ${badge.className}`}
                aria-hidden
              >
                <badge.icon className="size-4" />
                {badge.text}
              </span>
            )}
            {tile ? (
              <span key={tile} className="animate-tile-in flex items-center gap-5" aria-hidden>
                <span className="text-7xl leading-none font-bold text-slate-900">{tile}</span>
                <BrailleCell letter={tile} size="lg" decorative />
              </span>
            ) : (
              <span className="text-lg font-bold text-slate-600" aria-hidden>
                {state === "missing" ? `Needs ${word?.[i] ?? ""}` : state === "unused" ? "" : "Empty"}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
