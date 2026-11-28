// The real backend (backend/ in the project, served by `python tutor.py --serve` on port 8000).
// Vite proxies /api to that port in development (see vite.config.ts).
//
// Implemented against the backend: tray config, letter stats, confusion pairs, the parent summary,
// practice settings, and sessions (start, stop, live state, events and tiles).
//
// Still served by the mock until the backend has them: children, daily progress, word lists and
// the demo reset. Those calls go to mockApi so the pages keep working.
import type { Api, LiveSession, PracticeSettings, SessionEvent, TrayConfig } from "./types";
import { mockApi } from "./mock";

const BASE = "/api";

const UNREACHABLE =
  "The tutor isn't running. Start it with: python tutor.py --serve (in the backend folder), then try again.";

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(UNREACHABLE);
  }
  if (!res.ok) {
    let message = res.statusText || `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // Not JSON: keep the status text.
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

const enc = encodeURIComponent;

export const realApi: Api = {
  getTrayConfig: () => call<TrayConfig>("GET", "/tray-config"),

  // Children are still managed by the mock until the backend stores them.
  listChildren: mockApi.listChildren,
  createChild: mockApi.createChild,
  updateChild: mockApi.updateChild,
  deleteChild: mockApi.deleteChild,

  getLetterStats: (childId) => call("GET", `/children/${enc(childId)}/letter-stats`),
  getConfusionPairs: (childId) => call("GET", `/children/${enc(childId)}/confusions`),
  getProgress: mockApi.getProgress,
  getParentSummary: (childId) => call("GET", `/children/${enc(childId)}/summary`),

  // Custom word lists are not sent to the backend yet; sessions use the built-in word bank.
  listWordLists: mockApi.listWordLists,
  saveWordList: mockApi.saveWordList,
  deleteWordList: mockApi.deleteWordList,

  getSettings: (childId) => call<PracticeSettings>("GET", `/children/${enc(childId)}/settings`),
  saveSettings: (settings) =>
    call<PracticeSettings>("PUT", `/children/${enc(settings.childId)}/settings`, settings),

  startSession: (childId, mode) => call<LiveSession>("POST", "/sessions", { childId, mode }),
  stopSession: (sessionId) => call<LiveSession>("POST", `/sessions/${enc(sessionId)}/stop`),
  getLiveSession: (childId) => call<LiveSession | null>("GET", `/children/${enc(childId)}/live-session`),

  subscribeToSession(sessionId: string, onEvent: (event: SessionEvent) => void) {
    const source = new EventSource(`${BASE}/sessions/${enc(sessionId)}/events`);
    source.onmessage = (message) => {
      let event: SessionEvent;
      try {
        event = JSON.parse(message.data) as SessionEvent;
      } catch {
        return;
      }
      onEvent(event);
      if (event.type === "status" && event.status === "ended") source.close();
    };
    return () => source.close();
  },

  simulateTiles: (sessionId, slots, options) =>
    call("POST", `/sessions/${enc(sessionId)}/tiles`, { slots, submit: !!options?.submit }).then(() => undefined),

  // Demo only: resets the mock data. Backend progress is kept.
  resetDemoData: mockApi.resetDemoData,
};
