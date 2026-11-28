// The one entry point for data. Pages and components only ever call `api.*`.
// Swapping mocks for the real backend touches only this folder.
import type { Api } from "./types";
import { mockApi } from "./mock";
import { realApi } from "./real";

export const USING_MOCKS = import.meta.env.VITE_USE_MOCKS === "true";

export const api: Api = USING_MOCKS ? mockApi : realApi;
