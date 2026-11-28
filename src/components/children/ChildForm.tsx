import { useId, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import type { Child, ChildInput } from "../../api/types";
import { AVATAR_COLORS } from "../../lib/avatarColors";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { errorMessage } from "../../hooks/useAsync";

const MIN_AGE = 3;
const MAX_AGE = 18;

export function ChildForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: Child;
  submitLabel: string;
  onSubmit: (input: ChildInput) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [age, setAge] = useState(initial ? String(initial.age) : "");
  const [color, setColor] = useState<string>(initial?.avatarColor ?? AVATAR_COLORS[0].value);
  const [errors, setErrors] = useState<{ name?: string; age?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const nameId = useId();
  const ageId = useId();
  const nameErrorId = useId();
  const ageErrorId = useId();

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ageNumber = Number(age);
    const next: typeof errors = {};
    if (!name.trim()) next.name = "Please enter a name.";
    if (!age.trim() || !Number.isInteger(ageNumber) || ageNumber < MIN_AGE || ageNumber > MAX_AGE) {
      next.age = `Please enter an age from ${MIN_AGE} to ${MAX_AGE}.`;
    }
    setErrors(next);
    if (next.name || next.age) {
      document.getElementById(next.name ? nameId : ageId)?.focus();
      return;
    }
    setBusy(true);
    try {
      await onSubmit({ name: name.trim(), age: ageNumber, avatarColor: color });
    } catch (err) {
      setErrors({ form: errorMessage(err) });
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4" aria-hidden>
        <Avatar child={{ name: name || "?", avatarColor: color }} size="lg" />
        <div>
          <p className="text-lg font-bold text-slate-900">{name || "New child"}</p>
          <p className="text-slate-600">{age ? `Age ${age}` : "Age not set"}</p>
        </div>
      </div>

      <div>
        <label htmlFor={nameId} className="block font-bold text-slate-800">
          Name
        </label>
        <input
          id={nameId}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
          data-autofocus
          aria-invalid={!!errors.name}
          aria-describedby={errors.name ? nameErrorId : undefined}
          className="mt-1 h-11 w-full rounded-xl border border-slate-300 px-3"
        />
        {errors.name && (
          <p id={nameErrorId} className="mt-1 font-bold text-red-700">
            {errors.name}
          </p>
        )}
      </div>

      <div>
        <label htmlFor={ageId} className="block font-bold text-slate-800">
          Age
        </label>
        <input
          id={ageId}
          type="number"
          inputMode="numeric"
          min={MIN_AGE}
          max={MAX_AGE}
          value={age}
          onChange={(e) => setAge(e.target.value)}
          aria-invalid={!!errors.age}
          aria-describedby={errors.age ? ageErrorId : undefined}
          className="mt-1 h-11 w-32 rounded-xl border border-slate-300 px-3"
        />
        {errors.age && (
          <p id={ageErrorId} className="mt-1 font-bold text-red-700">
            {errors.age}
          </p>
        )}
      </div>

      <fieldset>
        <legend className="font-bold text-slate-800">Avatar colour</legend>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {AVATAR_COLORS.map((c) => {
            const checked = color === c.value;
            return (
              <label
                key={c.value}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2 has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-600 ${
                  checked ? "border-accent-600 bg-accent-50" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name="avatar-color"
                  value={c.value}
                  checked={checked}
                  onChange={() => setColor(c.value)}
                  className="sr-only"
                />
                <span className="grid size-7 place-items-center rounded-full" style={{ backgroundColor: c.value }} aria-hidden>
                  {checked && <Check className="size-4 text-white" />}
                </span>
                <span className="font-bold text-slate-800">{c.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {errors.form && (
        <p role="alert" className="font-bold text-red-700">
          {errors.form}
        </p>
      )}

      <div className="flex gap-3 border-t border-slate-200 pt-6">
        <Button type="submit" variant="primary" loading={busy}>
          {submitLabel}
        </Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  );
}
