// Placeholder for the real backend. Map each function onto the backend's endpoints when they exist.
// See "What the frontend needs from the backend" in CLAUDE.md.
import type { Api } from "./types";

function notImplemented(name: string): never {
  throw new Error(`api.${name} is not implemented yet. Set VITE_USE_MOCKS=true in .env to use the mock backend.`);
}

const reject = (name: string) => () => Promise.reject(new Error(`api.${name} is not implemented yet. Set VITE_USE_MOCKS=true in .env to use the mock backend.`));

export const realApi: Api = {
  getTrayConfig: reject("getTrayConfig"),
  listChildren: reject("listChildren"),
  createChild: reject("createChild"),
  updateChild: reject("updateChild"),
  deleteChild: reject("deleteChild"),
  getLetterStats: reject("getLetterStats"),
  getConfusionPairs: reject("getConfusionPairs"),
  getProgress: reject("getProgress"),
  getParentSummary: reject("getParentSummary"),
  listWordLists: reject("listWordLists"),
  saveWordList: reject("saveWordList"),
  deleteWordList: reject("deleteWordList"),
  getSettings: reject("getSettings"),
  saveSettings: reject("saveSettings"),
  startSession: reject("startSession"),
  stopSession: reject("stopSession"),
  getLiveSession: reject("getLiveSession"),
  subscribeToSession: () => notImplemented("subscribeToSession"),
  simulateTiles: reject("simulateTiles"),
  resetDemoData: reject("resetDemoData"),
};
