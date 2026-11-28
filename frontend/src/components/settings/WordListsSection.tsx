import { useId, useState, type FormEvent } from "react";
import { ListPlus } from "lucide-react";
import type { WordList } from "../../api/types";
import { ALPHABET } from "../../lib/braille";
import { BrailleCell } from "../BrailleCell";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { EmptyState } from "../ui/States";
import { errorMessage } from "../../hooks/useAsync";
import { WordListCard } from "./WordListCard";

export function WordListsSection({
  childName,
  lists,
  activeListId,
  availableLetters,
  traySlots,
  onCreate,
  onSave,
  onDelete,
  onMakeActive,
}: {
  childName: string;
  lists: WordList[];
  activeListId: string | null;
  availableLetters: string[];
  traySlots: number;
  onCreate: (name: string) => Promise<void>;
  onSave: (list: WordList) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onMakeActive: (id: string) => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nameId = useId();
  const missing = ALPHABET.filter((l) => !availableLetters.includes(l));

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please give the list a name.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onCreate(name.trim());
      setName("");
      setCreating(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title="Word lists"
      description={`Choose the words ${childName} practises. The active list is used for sessions.`}
      actions={
        !creating && (
          <Button variant="primary" onClick={() => setCreating(true)} icon={<ListPlus className="size-5" aria-hidden />}>
            New list
          </Button>
        )
      }
    >
      <div className="mb-5 rounded-xl bg-slate-50 p-4">
        <p className="font-bold text-slate-800">Letters with tiles</p>
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Letters with tiles">
          {availableLetters.map((l) => (
            <li key={l} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1">
              <span className="font-bold" aria-hidden>
                {l}
              </span>
              <BrailleCell letter={l} size="xs" />
            </li>
          ))}
        </ul>
        <p className="mt-3 text-slate-700">
          Words can be up to {traySlots} letters and use only these tiles. No tile yet for:{" "}
          <span className="font-bold tracking-wide">{missing.join(" ")}</span>.
        </p>
      </div>

      {creating && (
        <form onSubmit={create} className="mb-5 rounded-2xl border-2 border-dashed border-accent-300 p-5" noValidate>
          <label htmlFor={nameId} className="block font-bold text-slate-800">
            Name of the new list
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <input
              id={nameId}
              autoFocus
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              placeholder="e.g. Animals"
              aria-invalid={!!error}
              className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 placeholder:text-slate-500"
            />
            <Button type="submit" variant="primary" loading={busy}>
              Create list
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                setCreating(false);
                setName("");
                setError(null);
              }}
            >
              Cancel
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-2 font-bold text-red-700">
              {error}
            </p>
          )}
        </form>
      )}

      {lists.length === 0 && !creating ? (
        <EmptyState
          icon={<ListPlus className="size-10" />}
          title="No word lists yet"
          action={
            <Button variant="primary" onClick={() => setCreating(true)}>
              Create a word list
            </Button>
          }
        >
          Until there's an active list, sessions use a built-in set of short words.
        </EmptyState>
      ) : (
        <div className="space-y-4">
          {lists.map((list) => (
            <WordListCard
              key={list.id}
              list={list}
              active={list.id === activeListId}
              availableLetters={availableLetters}
              traySlots={traySlots}
              onSave={onSave}
              onDelete={() => onDelete(list.id)}
              onMakeActive={() => onMakeActive(list.id)}
            />
          ))}
        </div>
      )}
    </Card>
  );
}
