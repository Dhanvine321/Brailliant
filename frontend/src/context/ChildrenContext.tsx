import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useMatch } from "react-router-dom";
import { api } from "../api/client";
import type { Child, ChildInput } from "../api/types";

const LAST_CHILD_KEY = "braille-blocks-last-child";

type Status = "loading" | "success" | "error";

type ChildrenContextValue = {
  list: Child[];
  status: Status;
  error: Error | null;
  reload: () => Promise<void>;
  /** The child in the URL, or the last one viewed, or the first. */
  selectedChild: Child | null;
  createChild: (input: ChildInput) => Promise<Child>;
  updateChild: (id: string, patch: Partial<ChildInput>) => Promise<Child>;
  deleteChild: (id: string) => Promise<void>;
};

const ChildrenContext = createContext<ChildrenContextValue | null>(null);

export function ChildrenProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Child[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<Error | null>(null);
  const [lastId, setLastId] = useState<string | null>(() => localStorage.getItem(LAST_CHILD_KEY));

  const match = useMatch("/child/:childId/*");
  const urlChildId = match?.params.childId ?? null;

  const reload = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      setList(await api.listChildren());
      setStatus("success");
    } catch (e) {
      setError(e instanceof Error ? e : new Error(String(e)));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (urlChildId && list.some((c) => c.id === urlChildId)) {
      setLastId(urlChildId);
      localStorage.setItem(LAST_CHILD_KEY, urlChildId);
    }
  }, [urlChildId, list]);

  const selectedChild = useMemo(() => {
    const id = urlChildId ?? lastId;
    return list.find((c) => c.id === id) ?? (urlChildId ? null : list[0] ?? null);
  }, [list, urlChildId, lastId]);

  const createChild = useCallback(async (input: ChildInput) => {
    const child = await api.createChild(input);
    setList((l) => [...l, child]);
    return child;
  }, []);

  const updateChild = useCallback(async (id: string, patch: Partial<ChildInput>) => {
    const child = await api.updateChild(id, patch);
    setList((l) => l.map((c) => (c.id === id ? child : c)));
    return child;
  }, []);

  const deleteChild = useCallback(async (id: string) => {
    await api.deleteChild(id);
    setList((l) => l.filter((c) => c.id !== id));
  }, []);

  const value = useMemo(
    () => ({ list, status, error, reload, selectedChild, createChild, updateChild, deleteChild }),
    [list, status, error, reload, selectedChild, createChild, updateChild, deleteChild],
  );

  return <ChildrenContext.Provider value={value}>{children}</ChildrenContext.Provider>;
}

export function useChildren(): ChildrenContextValue {
  const value = useContext(ChildrenContext);
  if (!value) throw new Error("useChildren must be used inside ChildrenProvider");
  return value;
}
