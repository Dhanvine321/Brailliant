import { useCallback, useState } from "react";

/** useState that remembers its value in localStorage (UI preferences only, never app data). */
export function useStoredState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? initial : (JSON.parse(raw) as T);
    } catch {
      return initial;
    }
  });
  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Ignore storage errors; the preference just won't persist.
      }
    },
    [key],
  );
  return [value, set] as const;
}
