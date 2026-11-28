import { useId } from "react";

/** On/off switch: a <button role="switch"> with a visible label and on/off text. */
export function Switch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const labelId = useId();
  const descId = useId();
  return (
    <div className="flex items-start justify-between gap-6">
      <div>
        <p id={labelId} className="font-bold text-slate-800">
          {label}
        </p>
        {description && (
          <p id={descId} className="text-slate-600">
            {description}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={description ? descId : undefined}
        onClick={() => onChange(!checked)}
        className="flex shrink-0 items-center gap-3 rounded-full"
      >
        <span
          className={`relative inline-flex h-8 w-14 items-center rounded-full border-2 transition-colors ${
            checked ? "border-accent-700 bg-accent-700" : "border-slate-400 bg-slate-200"
          }`}
          aria-hidden
        >
          <span
            className={`inline-block size-6 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-0.5"}`}
          />
        </span>
        <span className="w-7 text-left font-bold text-slate-800" aria-hidden>
          {checked ? "On" : "Off"}
        </span>
      </button>
    </div>
  );
}
