import { useEffect, useId } from "react";
import { ChevronDown, Eraser, Keyboard, SendHorizontal, Undo2 } from "lucide-react";
import { BrailleCell } from "../BrailleCell";
import { Button } from "../ui/Button";
import { dotsFor } from "../../lib/braille";

const Kbd = ({ children }: { children: string }) => (
  <kbd className="rounded-md border border-slate-300 bg-white px-1.5 py-0.5 font-sans text-sm font-bold text-slate-800 shadow-[0_1px_0_#cbd5e1]">
    {children}
  </kbd>
);

/** Demo fallback when the hardware tray isn't available: place tiles by button or keyboard. */
export function SimulatorPanel({
  open,
  onToggle,
  enabled,
  availableLetters,
  status,
  onLetter,
  onUndo,
  onClear,
  onSubmit,
  touchOnly = false,
}: {
  open: boolean;
  onToggle: () => void;
  enabled: boolean;
  availableLetters: string[];
  status: string;
  onLetter: (letter: string) => void;
  onUndo: () => void;
  onClear: () => void;
  onSubmit: () => void;
  /** Like the real blocks: every letter is checked as it's placed, with no undo, clear or submit. */
  touchOnly?: boolean;
}) {
  const bodyId = useId();
  const headingId = useId();

  // Keyboard shortcuts: a letter places a tile, Backspace removes one, Enter checks the word.
  useEffect(() => {
    if (!open || !enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      const target = e.target as HTMLElement;
      if (target.closest("input, textarea, select, [contenteditable='true'], dialog")) return;
      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        onLetter(e.key.toUpperCase());
      } else if (touchOnly) {
        return;
      } else if (e.key === "Backspace") {
        e.preventDefault();
        onUndo();
      } else if (e.key === "Enter") {
        // Let Enter activate whatever button or link has focus.
        if (target.closest("button, a, summary, [role='button'], [role^='menuitem']")) return;
        e.preventDefault();
        onSubmit();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, enabled, onLetter, onUndo, onSubmit, touchOnly]);

  // Mouse clicks shouldn't move focus onto a letter button, or Enter would place that letter again.
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-slate-200 bg-white">
      <h2 id={headingId}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          className="flex w-full items-center gap-3 rounded-2xl px-6 py-5 text-left hover:bg-slate-50"
        >
          <Keyboard className="size-6 text-accent-700" aria-hidden />
          <span className="flex-1">
            <span className="block text-xl font-bold text-slate-900">Simulate tiles</span>
            <span className="block text-slate-600">No tray connected? Place tiles from here or with the keyboard.</span>
          </span>
          <ChevronDown className={`size-6 text-slate-600 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      </h2>

      <div id={bodyId} hidden={!open} className="border-t border-slate-200 px-6 pt-5 pb-6">
        {!enabled && <p className="mb-4 rounded-xl bg-slate-100 p-3 text-slate-700">Start a session to use the simulator.</p>}

        <div className="grid grid-cols-5 gap-2" role="group" aria-label="Letter tiles">
          {availableLetters.map((letter) => (
            <button
              key={letter}
              type="button"
              disabled={!enabled}
              onMouseDown={keepFocus}
              onClick={() => onLetter(letter)}
              aria-label={`Place ${letter}, dots ${dotsFor(letter).join(", ")}`}
              className="flex h-16 items-center justify-center gap-2.5 rounded-xl border-2 border-slate-300 bg-white text-2xl font-bold text-slate-900 shadow-[0_2px_0_#cbd5e1] transition hover:border-accent-500 hover:bg-accent-50 active:translate-y-0.5 active:shadow-none disabled:cursor-not-allowed disabled:opacity-50"
            >
              {letter}
              <BrailleCell letter={letter} size="sm" decorative />
            </button>
          ))}
        </div>

        {!touchOnly && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onMouseDown={keepFocus} disabled={!enabled} onClick={onUndo} icon={<Undo2 className="size-5" aria-hidden />}>
            Undo
          </Button>
          <Button onMouseDown={keepFocus} disabled={!enabled} onClick={onClear} icon={<Eraser className="size-5" aria-hidden />}>
            Clear
          </Button>
          <Button
            variant="primary"
            onMouseDown={keepFocus}
            disabled={!enabled}
            onClick={onSubmit}
            icon={<SendHorizontal className="size-5" aria-hidden />}
            className="ml-auto"
          >
            Submit
          </Button>
        </div>
        )}

        <h3 className="mt-5 text-sm font-bold text-slate-800">Keyboard shortcuts</h3>
        <ul className="mt-1.5 flex flex-wrap gap-x-6 gap-y-1.5 text-sm text-slate-700">
          <li>Type a letter to place its tile</li>
          {touchOnly ? (
            <li>Each letter is checked as soon as it's placed, like touching a block</li>
          ) : (
            <>
              <li>
                <Kbd>Backspace</Kbd> removes the last tile
              </li>
              <li>
                <Kbd>Enter</Kbd> checks the word
              </li>
            </>
          )}
        </ul>
        <p role="status" className="mt-2 min-h-6 text-sm font-bold text-slate-800">
          {status}
        </p>
      </div>
    </section>
  );
}
