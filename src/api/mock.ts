// In-memory mock of the backend, with ~300ms fake latency and a fake session engine.
// The store is mirrored to localStorage so a page refresh mid-demo keeps added children and progress.
//
// Dev helpers (mock only): add ?mockError to the URL to make every call fail, or ?mockSlow for 2s latency.
import type {
  Api,
  Child,
  ChildInput,
  LiveSession,
  PracticeSettings,
  SessionEvent,
  SessionMode,
  SimulateTilesOptions,
  WordList,
  WordListInput,
} from "./types";
import { AVAILABLE_LETTERS, TRAY_SLOTS } from "./mockConfig";
import {
  createSeedDb,
  defaultSettings,
  emptyProgress,
  FALLBACK_WORDS,
  MOCK_DB_VERSION,
  SENTENCES,
  type MockDb,
} from "./mockSeed";
import { challengeText, feedbackText, nextWordText } from "./mockGuide";
import { applySessionEvent, slotsToPlaced } from "../lib/session";
import { checkWord } from "../lib/words";
import { addDays, todayISO } from "../lib/dates";

const STORAGE_KEY = "braille-blocks-mock-db";

// ---------------------------------------------------------------- store

function loadDb(): MockDb {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MockDb;
      if (parsed.version === MOCK_DB_VERSION) return parsed;
    }
  } catch {
    // Corrupt or unavailable storage: fall back to fresh seed data.
  }
  return createSeedDb();
}

let db: MockDb = loadDb();

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Storage full or disabled: the in-memory store still works.
  }
}

const clone = <T>(value: T): T => (value === undefined ? value : structuredClone(value));

function flag(name: string): boolean {
  return typeof window !== "undefined" && new URLSearchParams(window.location.search).has(name);
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Fake latency, then run against the store and return a copy so callers can't mutate it. */
async function respond<T>(fn: () => T): Promise<T> {
  await sleep(flag("mockSlow") ? 2000 : 250 + Math.random() * 100);
  if (flag("mockError")) throw new Error("The server could not be reached. (Mock error: remove ?mockError from the address.)");
  const result = fn();
  persist();
  return clone(result);
}

function requireChild(childId: string): Child {
  const child = db.children.find((c) => c.id === childId);
  if (!child) throw new Error("We couldn't find that child. They may have been removed.");
  return child;
}

/** Pad a child's history with empty days so it always ends today (the store may be days old). */
function progressUpToToday(childId: string) {
  const list = (db.progress[childId] ??= emptyProgress());
  const today = todayISO();
  let last = list[list.length - 1]?.date;
  while (last && last < today) {
    last = addDays(last, 1);
    list.push({ date: last, minutesPracticed: 0, accuracy: 0, wordsMastered: 0 });
  }
  return list;
}

function newId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// ---------------------------------------------------------------- session engine

const PACE = {
  slow: { intro: 1500, settle: 1400, between: 4000 },
  normal: { intro: 1000, settle: 900, between: 2800 },
  fast: { intro: 700, settle: 600, between: 1800 },
} as const;

const MAX_ATTEMPTS = 3;

type Engine = {
  session: LiveSession;
  listeners: Set<(event: SessionEvent) => void>;
  timers: Set<ReturnType<typeof setTimeout>>;
  settleTimer: ReturnType<typeof setTimeout> | null;
  /** Serialises simulateTiles calls so fast typing can't arrive out of order. */
  chain: Promise<void>;
  phase: "starting" | "awaiting" | "between" | "ended";
  queue: string[];
  attemptsOnWord: number;
  lastCheckedKey: string | null;
  challengeCount: number;
  /** Sentence mode: the sentence in play and the word the child is on. */
  sentence: { words: string[]; index: number } | null;
  settings: PracticeSettings;
  childName: string;
  startedMs: number;
  baseToday: { minutes: number; accuracy: number; words: number };
  sessionCorrect: number;
  sessionTotal: number;
  sessionWords: number;
};

const engines = new Map<string, Engine>();

const now = () => new Date().toISOString();
const emptyTray = () => Array<string | null>(TRAY_SLOTS).fill(null);

function emit(engine: Engine, event: SessionEvent) {
  engine.session = applySessionEvent(engine.session, event);
  for (const listener of engine.listeners) listener(clone(event));
}

function later(engine: Engine, ms: number, fn: () => void) {
  const t = setTimeout(() => {
    engine.timers.delete(t);
    if (engine.phase !== "ended") fn();
  }, ms);
  engine.timers.add(t);
}

function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function buildQueue(engine: Engine): string[] {
  const { settings } = engine;
  const childId = engine.session.childId;
  const list = db.wordLists.find((l) => l.id === settings.activeWordListId);
  const spellable = (w: string) => checkWord(w, AVAILABLE_LETTERS, TRAY_SLOTS).errors.length === 0;

  if (engine.session.mode === "letter_drill") {
    let letters = (list?.words ?? []).filter((w) => w.length === 1 && spellable(w));
    if (letters.length === 0) {
      const top = [...(db.confusions[childId] ?? [])].sort((a, b) => b.count - a.count).slice(0, 2);
      const focus = db.summaries[childId]?.focusLetters ?? [];
      letters = [...new Set([...focus, ...top.flatMap((c) => [c.expected, c.placed])])].filter(spellable);
    }
    if (letters.length === 0) letters = [...AVAILABLE_LETTERS];
    // Repeat so a drill has plenty of turns.
    const repeated: string[] = [];
    while (repeated.length < 8) repeated.push(...letters);
    return shuffle(repeated);
  }

  if (engine.session.mode === "sentence") {
    // Every word must be spellable, and the longest word must fit the child's longest-word setting.
    const valid = SENTENCES.filter((s) => s.split(" ").every(spellable));
    const fits = valid.filter((s) => Math.max(...s.split(" ").map((w) => w.length)) <= settings.wordLengthMax);
    const pool = fits.length > 0 ? fits : valid;
    if (pool.length === 0) return FALLBACK_WORDS.filter(spellable);
    // Sentences that use words from the active list come first.
    const listWords = new Set(list?.words ?? []);
    const overlap = (s: string) => s.split(" ").filter((w) => listWords.has(w)).length;
    return shuffle(pool).sort((a, b) => overlap(b) - overlap(a));
  }

  const inRange = (w: string) => w.length >= settings.wordLengthMin && w.length <= settings.wordLengthMax;
  let words = (list?.words ?? []).filter((w) => spellable(w) && inRange(w));
  if (words.length === 0) words = FALLBACK_WORDS.filter((w) => spellable(w) && inRange(w));
  if (words.length === 0) words = FALLBACK_WORDS.filter(spellable);
  if (words.length === 0) words = [...AVAILABLE_LETTERS];
  return shuffle(words);
}

/** Next item from the queue, avoiding an immediate repeat of `previous`. */
function takeFromQueue(engine: Engine, previous: string | null): string {
  if (engine.queue.length === 0) engine.queue = buildQueue(engine);
  if (engine.queue.length > 1 && engine.queue[0] === previous) engine.queue.push(engine.queue.shift() as string);
  return engine.queue.shift() as string;
}

function nextChallenge(engine: Engine) {
  const sentenceMode = engine.session.mode === "sentence";
  let word: string;
  let intro = "";

  if (sentenceMode) {
    const current = engine.sentence;
    if (current && current.index < current.words.length - 1) {
      // Same sentence, next word.
      engine.sentence = { words: current.words, index: current.index + 1 };
    } else {
      // New sentence: the guide reads it whole first (see challengeText).
      const sentence = takeFromQueue(engine, current ? current.words.join(" ") : null);
      engine.sentence = { words: sentence.split(" "), index: 0 };
      if (engine.challengeCount > 0) intro = "Here's a new sentence. ";
    }
    word = engine.sentence.words[engine.sentence.index];
  } else {
    word = takeFromQueue(engine, engine.session.currentWord);
    if (engine.challengeCount > 0) intro = `${nextWordText()} `;
  }

  const spokenText =
    intro +
    challengeText({
      word,
      mode: engine.session.mode,
      hints: engine.settings.hintsEnabled,
      childName: engine.childName,
      isFirst: engine.challengeCount === 0,
      sentence: engine.sentence ?? undefined,
    });

  engine.challengeCount++;
  engine.attemptsOnWord = 0;
  engine.lastCheckedKey = null;
  engine.phase = "awaiting";
  emit(engine, {
    type: "challenge",
    at: now(),
    word,
    spokenText,
    ...(engine.sentence ? { sentence: [...engine.sentence.words], wordIndex: engine.sentence.index } : {}),
  });
}

function recordResult(engine: Engine, word: string, slots: (string | null)[], correct: boolean, firstTry: boolean) {
  const childId = engine.session.childId;
  const stats = (db.letterStats[childId] ??= []);
  const confusions = (db.confusions[childId] ??= []);
  const today = todayISO();

  for (let i = 0; i < word.length; i++) {
    const expected = word[i];
    const placed = slots[i];
    let stat = stats.find((s) => s.letter === expected);
    if (!stat) {
      stat = { letter: expected, attempts: 0, correct: 0, lastPracticed: null };
      stats.push(stat);
    }
    stat.attempts++;
    if (placed === expected) stat.correct++;
    stat.lastPracticed = today;
    if (placed && placed !== expected) {
      const pair = confusions.find((c) => c.expected === expected && c.placed === placed);
      if (pair) pair.count++;
      else confusions.push({ expected, placed, count: 1 });
    }
  }

  engine.sessionTotal++;
  if (correct) engine.sessionCorrect++;
  if (correct && firstTry && word.length > 1) engine.sessionWords++;
  updateToday(engine);
  persist();
}

function updateToday(engine: Engine) {
  if (engine.sessionTotal === 0) return;
  const list = progressUpToToday(engine.session.childId);
  const today = list[list.length - 1];
  const sessionMinutes = Math.max(1, Math.ceil((Date.now() - engine.startedMs) / 60_000));
  const sessionAccuracy = engine.sessionCorrect / engine.sessionTotal;
  const base = engine.baseToday;
  today.minutesPracticed = base.minutes + sessionMinutes;
  today.accuracy =
    Math.round(((base.accuracy * base.minutes + sessionAccuracy * sessionMinutes) / today.minutesPracticed) * 100) / 100;
  today.wordsMastered = base.words + engine.sessionWords;
}

function checkTray(engine: Engine) {
  const word = engine.session.currentWord;
  if (!word || engine.phase !== "awaiting") return;
  const slots = [...engine.session.slots];
  const placed = slotsToPlaced(slots);
  const correct = placed === word;

  engine.lastCheckedKey = slots.join("|");
  engine.attemptsOnWord++;
  const finalAttempt = !correct && engine.attemptsOnWord >= MAX_ATTEMPTS;

  emit(engine, {
    type: "result",
    at: now(),
    word,
    placed,
    correct,
    feedbackText: feedbackText({ word, slots, correct, finalAttempt, sentence: engine.sentence ?? undefined }),
  });
  recordResult(engine, word, slots, correct, engine.attemptsOnWord === 1);

  if (correct || finalAttempt) {
    engine.phase = "between";
    const pace = PACE[engine.settings.pace];
    // Inside a sentence, keep the rhythm going: a shorter pause before the next word.
    const midSentence = engine.sentence != null && engine.sentence.index < engine.sentence.words.length - 1;
    later(engine, midSentence ? Math.round(pace.between * 0.6) : pace.between, () => {
      // In real life the child lifts the tiles out; the mock clears the tray for them.
      emit(engine, { type: "tiles_changed", at: now(), slots: emptyTray() });
      later(engine, 500, () => nextChallenge(engine));
    });
  }
}

function endEngine(engine: Engine) {
  if (engine.phase === "ended") return;
  for (const t of engine.timers) clearTimeout(t);
  engine.timers.clear();
  if (engine.settleTimer) clearTimeout(engine.settleTimer);
  updateToday(engine);
  engine.phase = "ended";
  emit(engine, { type: "status", at: now(), status: "ended" });
  engines.delete(engine.session.id);
  persist();
}

function engineFor(sessionId: string): Engine {
  const engine = engines.get(sessionId);
  if (!engine) throw new Error("That session has already ended.");
  return engine;
}

// ---------------------------------------------------------------- API

export const mockApi: Api = {
  getTrayConfig: () => respond(() => ({ availableLetters: [...AVAILABLE_LETTERS], traySlots: TRAY_SLOTS })),

  listChildren: () => respond(() => [...db.children].sort((a, b) => a.createdAt.localeCompare(b.createdAt))),

  createChild: (input: ChildInput) =>
    respond(() => {
      const name = input.name.trim();
      if (!name) throw new Error("Please enter a name.");
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "child";
      const child: Child = { ...input, name, id: newId(slug), createdAt: now() };
      db.children.push(child);
      db.letterStats[child.id] = AVAILABLE_LETTERS.map((letter) => ({ letter, attempts: 0, correct: 0, lastPracticed: null }));
      db.confusions[child.id] = [];
      db.progress[child.id] = emptyProgress();
      db.summaries[child.id] = null;
      db.settings[child.id] = defaultSettings(child.id);
      return child;
    }),

  updateChild: (id: string, patch: Partial<ChildInput>) =>
    respond(() => {
      const child = requireChild(id);
      if (patch.name !== undefined && !patch.name.trim()) throw new Error("Please enter a name.");
      Object.assign(child, patch, patch.name ? { name: patch.name.trim() } : {});
      return child;
    }),

  deleteChild: (id: string) =>
    respond(() => {
      requireChild(id);
      for (const engine of [...engines.values()]) if (engine.session.childId === id) endEngine(engine);
      db.children = db.children.filter((c) => c.id !== id);
      db.wordLists = db.wordLists.filter((l) => l.childId !== id);
      delete db.letterStats[id];
      delete db.confusions[id];
      delete db.progress[id];
      delete db.summaries[id];
      delete db.settings[id];
    }),

  getLetterStats: (childId: string) =>
    respond(() => {
      requireChild(childId);
      return db.letterStats[childId] ?? [];
    }),

  getConfusionPairs: (childId: string) =>
    respond(() => {
      requireChild(childId);
      return [...(db.confusions[childId] ?? [])].sort((a, b) => b.count - a.count);
    }),

  getProgress: (childId: string, days: number) =>
    respond(() => {
      requireChild(childId);
      return progressUpToToday(childId).slice(-days);
    }),

  getParentSummary: (childId: string) =>
    respond(() => {
      requireChild(childId);
      return db.summaries[childId] ?? null;
    }),

  listWordLists: (childId: string) =>
    respond(() => {
      requireChild(childId);
      return db.wordLists.filter((l) => l.childId === childId);
    }),

  saveWordList: (input: WordListInput) =>
    respond(() => {
      requireChild(input.childId);
      const name = input.name.trim();
      if (!name) throw new Error("Please give the list a name.");
      const words = [...new Set(input.words.map((w) => w.trim().toUpperCase()).filter(Boolean))];
      const existing = input.id ? db.wordLists.find((l) => l.id === input.id) : undefined;
      if (existing) {
        existing.name = name;
        existing.words = words;
        return existing;
      }
      const list: WordList = { id: newId(`${input.childId}-list`), childId: input.childId, name, words };
      db.wordLists.push(list);
      return list;
    }),

  deleteWordList: (id: string) =>
    respond(() => {
      db.wordLists = db.wordLists.filter((l) => l.id !== id);
      for (const s of Object.values(db.settings)) if (s.activeWordListId === id) s.activeWordListId = null;
    }),

  getSettings: (childId: string) =>
    respond(() => {
      requireChild(childId);
      return (db.settings[childId] ??= defaultSettings(childId));
    }),

  saveSettings: (settings: PracticeSettings) =>
    respond(() => {
      requireChild(settings.childId);
      const { wordLengthMin: min, wordLengthMax: max } = settings;
      if (min < 1 || max > TRAY_SLOTS || min > max) {
        throw new Error(`Word length must be between 1 and ${TRAY_SLOTS}, with the minimum no bigger than the maximum.`);
      }
      db.settings[settings.childId] = { ...settings };
      return db.settings[settings.childId];
    }),

  startSession: (childId: string, mode: SessionMode) =>
    respond(() => {
      const child = requireChild(childId);
      for (const engine of [...engines.values()]) if (engine.session.childId === childId) endEngine(engine);

      const todayEntry = progressUpToToday(childId).at(-1)!;
      const session: LiveSession = {
        id: newId("session"),
        childId,
        mode,
        status: "idle",
        startedAt: now(),
        currentWord: null,
        slots: emptyTray(),
        score: { correct: 0, total: 0 },
        events: [],
      };
      const settings = db.settings[childId] ?? defaultSettings(childId);
      const engine: Engine = {
        session,
        listeners: new Set(),
        timers: new Set(),
        settleTimer: null,
        chain: Promise.resolve(),
        phase: "starting",
        queue: [],
        attemptsOnWord: 0,
        lastCheckedKey: null,
        challengeCount: 0,
        sentence: null,
        settings: { ...settings },
        childName: child.name,
        startedMs: Date.now(),
        baseToday: { minutes: todayEntry.minutesPracticed, accuracy: todayEntry.accuracy, words: todayEntry.wordsMastered },
        sessionCorrect: 0,
        sessionTotal: 0,
        sessionWords: 0,
      };
      engines.set(session.id, engine);
      emit(engine, { type: "status", at: now(), status: "running" });
      later(engine, PACE[settings.pace].intro, () => nextChallenge(engine));
      return engine.session;
    }),

  stopSession: (sessionId: string) =>
    respond(() => {
      const engine = engineFor(sessionId);
      endEngine(engine);
      return engine.session;
    }),

  getLiveSession: (childId: string) =>
    respond(() => {
      const engine = [...engines.values()].find((e) => e.session.childId === childId && e.phase !== "ended");
      return engine ? engine.session : null;
    }),

  subscribeToSession(sessionId: string, onEvent: (event: SessionEvent) => void) {
    const engine = engines.get(sessionId);
    if (!engine) return () => {};
    engine.listeners.add(onEvent);
    return () => {
      engine.listeners.delete(onEvent);
    };
  },

  simulateTiles(sessionId: string, slots: (string | null)[], options: SimulateTilesOptions = {}) {
    const engine = engines.get(sessionId);
    if (!engine) return Promise.reject(new Error("That session has already ended."));
    const run = async () => {
      await sleep(60);
      if (engine.phase === "ended") throw new Error("That session has already ended.");
      const tray = emptyTray().map((_, i) => slots[i]?.toUpperCase() ?? null);
      const changed = tray.join("|") !== engine.session.slots.join("|");
      if (changed) emit(engine, { type: "tiles_changed", at: now(), slots: tray });

      if (engine.phase !== "awaiting" || !engine.session.currentWord) return;
      if (engine.settleTimer) clearTimeout(engine.settleTimer);
      engine.settleTimer = null;

      const filled = tray.filter((s) => s != null).length;
      if (options.submit) {
        if (filled > 0) checkTray(engine);
        return;
      }
      // Like the hardware: once enough tiles are in, wait a moment for the child to settle, then check.
      const key = tray.join("|");
      if (filled >= engine.session.currentWord.length && key !== engine.lastCheckedKey) {
        engine.settleTimer = setTimeout(() => {
          engine.settleTimer = null;
          if (engine.phase === "awaiting") checkTray(engine);
        }, PACE[engine.settings.pace].settle);
      }
    };
    const result = engine.chain.then(run);
    engine.chain = result.catch(() => {});
    return result;
  },

  resetDemoData: () =>
    respond(() => {
      for (const engine of [...engines.values()]) endEngine(engine);
      db = createSeedDb();
    }),
};
