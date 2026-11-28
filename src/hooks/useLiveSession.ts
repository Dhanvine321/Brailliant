import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import type { LiveSession, SessionEvent, SessionMode } from "../api/types";
import { applySessionEvent } from "../lib/session";
import { errorMessage } from "./useAsync";

/**
 * Loads the child's current session (if any), keeps it up to date from the event stream,
 * and offers start/stop plus the tile simulator actions.
 */
export function useLiveSession(childId: string) {
  const [session, setSession] = useState<LiveSession | null>(null);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** The most recent event that arrived live (not restored from a snapshot). Drives celebrations. */
  const [liveEvent, setLiveEvent] = useState<SessionEvent | null>(null);
  const [nonce, setNonce] = useState(0);

  const unsubscribe = useRef<(() => void) | null>(null);
  // The simulator's own view of the tray, so fast typing never works from a stale copy.
  const draft = useRef<(string | null)[]>([]);
  const pending = useRef(0);

  const attach = useCallback((snapshot: LiveSession) => {
    unsubscribe.current?.();
    unsubscribe.current = null;
    setSession(snapshot);
    setLiveEvent(null);
    draft.current = [...snapshot.slots];
    if (snapshot.status === "ended") return;
    unsubscribe.current = api.subscribeToSession(snapshot.id, (event) => {
      setSession((prev) => (prev && prev.id === snapshot.id ? applySessionEvent(prev, event) : prev));
      setLiveEvent(event);
      if (event.type === "tiles_changed" && pending.current === 0) draft.current = [...event.slots];
      if (event.type === "status" && event.status === "ended") {
        unsubscribe.current?.();
        unsubscribe.current = null;
      }
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoadState("loading");
    setSession(null);
    setActionError(null);
    api.getLiveSession(childId).then(
      (s) => {
        if (cancelled) return;
        if (s) attach(s);
        setLoadState("ready");
      },
      (e: unknown) => {
        if (cancelled) return;
        setLoadError(errorMessage(e));
        setLoadState("error");
      },
    );
    return () => {
      cancelled = true;
      unsubscribe.current?.();
      unsubscribe.current = null;
    };
  }, [childId, attach, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const start = useCallback(
    async (mode: SessionMode) => {
      setBusy(true);
      setActionError(null);
      try {
        attach(await api.startSession(childId, mode));
        return true;
      } catch (e) {
        setActionError(`The session didn't start. ${errorMessage(e)}`);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [childId, attach],
  );

  const stop = useCallback(async () => {
    if (!session) return;
    setBusy(true);
    setActionError(null);
    try {
      const ended = await api.stopSession(session.id);
      unsubscribe.current?.();
      unsubscribe.current = null;
      setSession(ended);
    } catch (e) {
      setActionError(`The session didn't stop. ${errorMessage(e)}`);
    } finally {
      setBusy(false);
    }
  }, [session]);

  const sendTiles = useCallback(
    async (next: (string | null)[], submit = false) => {
      if (!session || session.status !== "running") return;
      draft.current = next;
      pending.current++;
      try {
        await api.simulateTiles(session.id, next, { submit });
      } catch (e) {
        setActionError(`The simulated tiles weren't sent. ${errorMessage(e)}`);
      } finally {
        pending.current--;
      }
    },
    [session],
  );

  /** Puts a tile in the next empty slot. Returns the slot index, or -1 if the tray is full. */
  const placeTile = useCallback(
    (letter: string) => {
      const index = draft.current.findIndex((s) => s == null);
      if (index === -1) return -1;
      const next = [...draft.current];
      next[index] = letter;
      void sendTiles(next);
      return index;
    },
    [sendTiles],
  );

  /** Removes the right-most tile. Returns what was removed, or null if the tray was empty. */
  const undoTile = useCallback(() => {
    let index = -1;
    draft.current.forEach((s, i) => {
      if (s != null) index = i;
    });
    if (index === -1) return null;
    const removed = { letter: draft.current[index] as string, index };
    const next = [...draft.current];
    next[index] = null;
    void sendTiles(next);
    return removed;
  }, [sendTiles]);

  const clearTiles = useCallback(() => {
    if (draft.current.every((s) => s == null)) return false;
    void sendTiles(draft.current.map(() => null));
    return true;
  }, [sendTiles]);

  const submit = useCallback(() => {
    if (draft.current.every((s) => s == null)) return false;
    void sendTiles([...draft.current], true);
    return true;
  }, [sendTiles]);

  return {
    session,
    loadState,
    loadError,
    reload,
    actionError,
    clearActionError: () => setActionError(null),
    busy,
    liveEvent,
    start,
    stop,
    placeTile,
    undoTile,
    clearTiles,
    submit,
  };
}
