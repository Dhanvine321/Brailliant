import { useEffect, useId, useState, type FormEvent } from "react";
import { Check, Save } from "lucide-react";
import type { Difficulty, Pace, PracticeSettings, SessionMode } from "../../api/types";
import { MODE_DESCRIPTIONS, MODE_LABELS, MODES } from "../../lib/session";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Switch } from "../ui/Switch";
import { errorMessage } from "../../hooks/useAsync";

const DIFFICULTY_HELP: Record<Difficulty, string> = {
  comfort: "The guide keeps coming back to the letters the child finds hard, so practice builds confidence.",
  difficult: "The guide favours letters with more dots, so the work stretches a confident child.",
};

const PACE_HELP: Record<Pace, string> = {
  slow: "Long pauses between words. Good for beginners.",
  normal: "A steady rhythm for most children.",
  fast: "Short pauses, for confident spellers.",
};

export function SessionSettingsForm({
  saved,
  traySlots,
  onSave,
}: {
  saved: PracticeSettings;
  traySlots: number;
  onSave: (settings: PracticeSettings) => Promise<void>;
}) {
  const [draft, setDraft] = useState(saved);
  const [status, setStatus] = useState<{ kind: "idle" | "saving" | "saved" | "error"; message?: string }>({ kind: "idle" });
  const minId = useId();
  const maxId = useId();
  const lengthErrorId = useId();

  // Pick up changes saved elsewhere (e.g. the active list or a practice plan).
  useEffect(() => setDraft((d) => ({ ...d, mode: saved.mode, activeWordListId: saved.activeWordListId })), [saved.mode, saved.activeWordListId]);

  const dirty =
    draft.mode !== saved.mode ||
    draft.wordLengthMin !== saved.wordLengthMin ||
    draft.wordLengthMax !== saved.wordLengthMax ||
    draft.hintsEnabled !== saved.hintsEnabled ||
    draft.pace !== saved.pace ||
    draft.difficulty !== saved.difficulty;
  const lengthError = draft.wordLengthMin > draft.wordLengthMax ? "The shortest length can't be more than the longest." : null;

  const update = (patch: Partial<PracticeSettings>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setStatus({ kind: "idle" });
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (lengthError) return;
    setStatus({ kind: "saving" });
    try {
      await onSave({ ...draft, activeWordListId: saved.activeWordListId });
      setStatus({ kind: "saved" });
    } catch (err) {
      setStatus({ kind: "error", message: errorMessage(err) });
    }
  }

  const lengths = Array.from({ length: traySlots }, (_, i) => i + 1);

  return (
    <Card title="Sessions" description="How the guide runs each practice session.">
      <form onSubmit={submit} className="space-y-8" noValidate>
        <fieldset>
          <legend className="font-bold text-slate-800">Default session mode</legend>
          <p className="text-slate-600">Used when a session starts. You can still pick another mode on the Live session page.</p>
          <div className="mt-3 grid gap-3 lg:grid-cols-3">
            {MODES.map((m: SessionMode) => {
              const checked = draft.mode === m;
              return (
                <label
                  key={m}
                  className={`relative flex cursor-pointer gap-3 rounded-xl border-2 p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-600 ${
                    checked ? "border-accent-600 bg-accent-50" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="mode"
                    value={m}
                    checked={checked}
                    onChange={() => update({ mode: m })}
                    className="mt-1 size-5 accent-accent-700"
                  />
                  <span>
                    <span className="block font-bold text-slate-900">{MODE_LABELS[m]}</span>
                    <span className="block text-sm text-slate-600">{MODE_DESCRIPTIONS[m]}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <div>
          <SegmentedControl
            legend="Difficulty"
            hideLegend={false}
            value={draft.difficulty}
            onChange={(difficulty) => update({ difficulty })}
            options={[
              { value: "comfort", label: "Comfort" },
              { value: "difficult", label: "Difficult" },
            ]}
          />
          <p className="mt-2 text-slate-600">{DIFFICULTY_HELP[draft.difficulty]}</p>
        </div>

        <fieldset>
          <legend className="font-bold text-slate-800">Word length</legend>
          <p className="text-slate-600">
            The tray has {traySlots} slots, so words can be up to {traySlots} letters long. In sentence mode, the longest
            setting limits the longest word in each sentence.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-4">
            <div>
              <label htmlFor={minId} className="block text-sm font-bold text-slate-700">
                Shortest
              </label>
              <select
                id={minId}
                value={draft.wordLengthMin}
                onChange={(e) => update({ wordLengthMin: Number(e.target.value) })}
                aria-describedby={lengthError ? lengthErrorId : undefined}
                aria-invalid={!!lengthError}
                className="mt-1 h-11 w-36 rounded-xl border border-slate-300 bg-white px-3"
              >
                {lengths.map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "letter" : "letters"}
                  </option>
                ))}
              </select>
            </div>
            <span className="pb-2.5 text-slate-600">to</span>
            <div>
              <label htmlFor={maxId} className="block text-sm font-bold text-slate-700">
                Longest
              </label>
              <select
                id={maxId}
                value={draft.wordLengthMax}
                onChange={(e) => update({ wordLengthMax: Number(e.target.value) })}
                aria-describedby={lengthError ? lengthErrorId : undefined}
                aria-invalid={!!lengthError}
                className="mt-1 h-11 w-36 rounded-xl border border-slate-300 bg-white px-3"
              >
                {lengths.map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? "letter" : "letters"}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {lengthError && (
            <p id={lengthErrorId} role="alert" className="mt-2 font-bold text-red-700">
              {lengthError}
            </p>
          )}
        </fieldset>

        <Switch
          label="Hints"
          description="The guide says the dots of the first letter when it asks for a word."
          checked={draft.hintsEnabled}
          onChange={(hintsEnabled) => update({ hintsEnabled })}
        />

        <div>
          <SegmentedControl
            legend="Pace"
            hideLegend={false}
            value={draft.pace}
            onChange={(pace) => update({ pace })}
            options={(["slow", "normal", "fast"] as Pace[]).map((p) => ({ value: p, label: p[0].toUpperCase() + p.slice(1) }))}
          />
          <p className="mt-2 text-slate-600">{PACE_HELP[draft.pace]}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-6">
          <Button type="submit" variant="primary" loading={status.kind === "saving"} disabled={!dirty || !!lengthError} icon={<Save className="size-5" aria-hidden />}>
            Save settings
          </Button>
          <p role="status" className="text-slate-700">
            {status.kind === "saved" && !dirty && (
              <span className="flex items-center gap-1.5 font-bold text-green-800">
                <Check className="size-5" aria-hidden /> Settings saved
              </span>
            )}
            {status.kind !== "saved" && dirty && "You have unsaved changes."}
          </p>
          {status.kind === "error" && (
            <p role="alert" className="font-bold text-red-700">
              Not saved: {status.message}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
