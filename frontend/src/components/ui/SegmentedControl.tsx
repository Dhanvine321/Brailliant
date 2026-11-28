import { useId, type ReactNode } from "react";

/** Native radio buttons styled as a segmented control: arrow keys work for free. */
export function SegmentedControl<T extends string | number>({
  legend,
  value,
  options,
  onChange,
  size = "md",
  hideLegend = true,
  disabled = false,
}: {
  disabled?: boolean;
  legend: string;
  value: T;
  options: { value: T; label: ReactNode }[];
  onChange: (value: T) => void;
  size?: "md" | "lg";
  hideLegend?: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="min-w-0 disabled:opacity-60" disabled={disabled}>
      <legend className={hideLegend ? "sr-only" : "mb-2 font-bold text-slate-800"}>{legend}</legend>
      <div className="inline-flex rounded-xl border border-slate-300 bg-slate-100 p-1">
        {options.map((option) => {
          const id = `${name}-${option.value}`;
          const checked = option.value === value;
          return (
            <div key={String(option.value)} className="relative">
              <input
                type="radio"
                id={id}
                name={name}
                className="peer sr-only"
                checked={checked}
                onChange={() => onChange(option.value)}
              />
              <label
                htmlFor={id}
                className={`flex items-center gap-2 rounded-lg font-bold transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent-600 ${
                  size === "lg" ? "px-5 py-2.5 text-lg" : "px-3 py-1.5"
                } ${checked ? "bg-white text-accent-800 shadow-sm" : "text-slate-700 hover:text-slate-900"}`}
              >
                {option.label}
              </label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
