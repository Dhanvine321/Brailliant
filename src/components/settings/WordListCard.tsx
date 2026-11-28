import { useId, useState, type FormEvent } from "react";
import { AlertTriangle, Check, CheckCircle2, Pencil, Plus, Trash2, X } from "lucide-react";
import type { WordList } from "../../api/types";
import { checkWord } from "../../lib/words";
import { Button } from "../ui/Button";
import { ConfirmDialog } from "../ui/Dialog";
import { errorMessage } from "../../hooks/useAsync";

export function WordListCard({
  list,
  active,
  availableLetters,
  traySlots,
  onSave,
  onDelete,
  onMakeActive,
}: {
  list: WordList;
  active: boolean;
  availableLetters: string[];
  traySlots: number;
  onSave: (list: WordList) => Promise<void>;
  onDelete: () => Promise<void>;
  onMakeActive: () => Promise<void>;
}) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(list.name);
  const [newWord, setNewWord] = useState("");
  const [wordError, setWordError] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const headingId = useId();
  const nameId = useId();
  const wordId = useId();
  const wordErrorId = useId();
  const wordHelpId = useId();

  async function run(action: () => Promise<void>, done: string) {
    setBusy(true);
    setError(null);
    try {
      await action();
      setStatus(done);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  function addWord(e: FormEvent) {
    e.preventDefault();
    const check = checkWord(newWord, availableLetters, traySlots);
    if (check.errors.length > 0) {
      setWordError(check.errors.join(" "));
      return;
    }
    if (list.words.includes(check.word)) {
      setWordError(`${check.word} is already in this list.`);
      return;
    }
    setWordError(null);
    setNewWord("");
    void run(() => onSave({ ...list, words: [...list.words, check.word] }), `Added ${check.word}.`);
  }

  function rename(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please give the list a name.");
      return;
    }
    setRenaming(false);
    if (name.trim() === list.name) return;
    void run(() => onSave({ ...list, name: name.trim() }), `Renamed to ${name.trim()}.`);
  }

  const invalidWords = list.words
    .map((w) => ({ word: w, check: checkWord(w, availableLetters, traySlots) }))
    .filter((w) => w.check.errors.length > 0);

  return (
    <article
      aria-labelledby={headingId}
      className={`rounded-2xl border-2 p-5 ${active ? "border-accent-600 bg-accent-50/50" : "border-slate-200 bg-white"}`}
    >
      <div className="flex flex-wrap items-center gap-3">
        {renaming ? (
          <form onSubmit={rename} className="flex flex-1 items-center gap-2">
            <label htmlFor={nameId} className="sr-only">
              List name
            </label>
            <input
              id={nameId}
              value={name}
              autoFocus
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setName(list.name);
                  setRenaming(false);
                }
              }}
              className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-lg font-bold"
            />
            <Button type="submit" size="sm" variant="primary" icon={<Check className="size-4" aria-hidden />}>
              Save name
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setName(list.name);
                setRenaming(false);
              }}
            >
              Cancel
            </Button>
          </form>
        ) : (
          <>
            <h3 id={headingId} className="text-lg font-bold text-slate-900">
              {list.name}
            </h3>
            {active && (
              <span className="flex items-center gap-1 rounded-full bg-accent-700 px-2.5 py-0.5 text-sm font-bold text-white">
                <CheckCircle2 className="size-4" aria-hidden />
                Active list
              </span>
            )}
            <span className="text-sm text-slate-600">
              {list.words.length} {list.words.length === 1 ? "word" : "words"}
            </span>
            <div className="ml-auto flex flex-wrap gap-2">
              {!active && (
                <Button size="sm" variant="secondary" onClick={() => run(onMakeActive, `${list.name} is now the active list.`)} disabled={busy}>
                  Make active
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setRenaming(true)}
                icon={<Pencil className="size-4" aria-hidden />}
                aria-label={`Rename ${list.name}`}
              >
                Rename
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirmDelete(true)}
                icon={<Trash2 className="size-4" aria-hidden />}
                aria-label={`Delete ${list.name}`}
                className="text-red-700 hover:bg-red-50"
              >
                Delete
              </Button>
            </div>
          </>
        )}
      </div>

      {list.words.length === 0 ? (
        <p className="mt-3 text-slate-600">No words yet. Add the first one below.</p>
      ) : (
        <ul className="mt-4 flex flex-wrap gap-2" aria-label={`Words in ${list.name}`}>
          {list.words.map((word) => {
            const check = checkWord(word, availableLetters, traySlots);
            const ok = check.errors.length === 0;
            return (
              <li
                key={word}
                className={`flex items-center gap-1 rounded-full border py-1 pr-1 pl-3 font-bold tracking-wide ${
                  ok ? "border-slate-300 bg-white text-slate-900" : "border-amber-600 bg-amber-50 text-amber-900"
                }`}
              >
                {!ok && <AlertTriangle className="size-4" aria-hidden />}
                <span>
                  {word}
                  {!ok && <span className="sr-only"> (can't be spelled: {check.errors.join(" ")})</span>}
                </span>
                <button
                  type="button"
                  onClick={() => run(() => onSave({ ...list, words: list.words.filter((w) => w !== word) }), `Removed ${word}.`)}
                  aria-label={`Remove ${word}`}
                  className="grid size-7 place-items-center rounded-full text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {invalidWords.length > 0 && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-amber-900">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" aria-hidden />
          <ul className="space-y-0.5">
            {invalidWords.map(({ word, check }) => (
              <li key={word}>
                <span className="font-bold">{word}</span> will be skipped: {check.errors.join(" ")}
              </li>
            ))}
          </ul>
        </div>
      )}

      <form onSubmit={addWord} className="mt-4 flex flex-wrap items-start gap-2" noValidate>
        <div className="min-w-0 flex-1">
          <label htmlFor={wordId} className="sr-only">
            Add a word to {list.name}
          </label>
          <input
            id={wordId}
            value={newWord}
            onChange={(e) => {
              setNewWord(e.target.value.toUpperCase());
              setWordError(null);
            }}
            placeholder="Add a word, e.g. DOG"
            autoComplete="off"
            spellCheck={false}
            maxLength={12}
            aria-invalid={!!wordError}
            aria-describedby={`${wordHelpId}${wordError ? ` ${wordErrorId}` : ""}`}
            className="h-11 w-full rounded-xl border border-slate-300 px-3 font-bold tracking-wide uppercase placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-500 placeholder:normal-case"
          />
          <p id={wordHelpId} className="sr-only">
            Up to {traySlots} letters, using only {availableLetters.join(", ")}.
          </p>
          {wordError && (
            <p id={wordErrorId} role="alert" className="mt-1 font-bold text-red-700">
              {wordError}
            </p>
          )}
        </div>
        <Button type="submit" disabled={busy || !newWord.trim()} icon={<Plus className="size-4" aria-hidden />}>
          Add word
        </Button>
      </form>

      <p role="status" className="mt-2 min-h-6 text-sm text-slate-700">
        {status}
      </p>
      {error && (
        <p role="alert" className="text-sm font-bold text-red-700">
          {error}
        </p>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete "${list.name}"?`}
        confirmLabel="Delete list"
        busy={busy}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          await run(onDelete, "");
          setConfirmDelete(false);
        }}
      >
        The list and its {list.words.length} words will be removed.
        {active && " It's the active list, so sessions will use the built-in words until you pick another."}
      </ConfirmDialog>
    </article>
  );
}
