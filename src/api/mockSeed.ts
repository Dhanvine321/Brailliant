// Believable seed data for the demo: 3 children, 21 days of history each, each with a different weak spot.
import type {
  Child,
  ConfusionPair,
  DailyProgress,
  LetterStat,
  ParentSummary,
  PracticeSettings,
  WordList,
} from "./types";
import { AVAILABLE_LETTERS } from "./mockConfig";
import { daysAgoISO } from "../lib/dates";

export const MOCK_DB_VERSION = 3;

export type MockDb = {
  version: number;
  children: Child[];
  letterStats: Record<string, LetterStat[]>;
  confusions: Record<string, ConfusionPair[]>;
  /** Oldest first, one entry per day. */
  progress: Record<string, DailyProgress[]>;
  summaries: Record<string, ParentSummary | null>;
  wordLists: WordList[];
  settings: Record<string, PracticeSettings>;
};

export const HISTORY_DAYS = 21;

/** Small deterministic PRNG so the demo looks the same on every reset. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Profile = {
  child: Omit<Child, "createdAt">;
  seed: number;
  accuracyStart: number;
  accuracyEnd: number;
  /** Days ago (0 = today) with no practice. */
  skipDays: number[];
  minutes: [number, number];
  wordsPerDay: [number, number];
  /** Target accuracy per letter; null means not practised yet. */
  letters: Record<string, number | null>;
  attempts: [number, number];
  confusions: ConfusionPair[];
  wordLists: { name: string; words: string[] }[];
  activeList: number | null;
  settings: Omit<PracticeSettings, "childId" | "activeWordListId">;
  focusLetters: string[];
  summary: (s: { sessions: number; avgMinutes: number; accuracy: number }) => string;
};

const PROFILES: Profile[] = [
  {
    child: { id: "aisha", name: "Aisha", age: 7, avatarColor: "#6d28d9" },
    seed: 7,
    accuracyStart: 0.56,
    accuracyEnd: 0.83,
    skipDays: [3, 5, 6, 11, 12, 17],
    minutes: [9, 16],
    wordsPerDay: [0, 2],
    letters: { C: 0.96, A: 0.97, T: 0.93, O: 0.86, G: 0.79, S: 0.81, E: 0.75, I: 0.71, D: 0.52, F: 0.47 },
    attempts: [34, 62],
    confusions: [
      { expected: "D", placed: "F", count: 9 },
      { expected: "F", placed: "D", count: 6 },
      { expected: "I", placed: "E", count: 3 },
      { expected: "G", placed: "D", count: 2 },
      { expected: "S", placed: "T", count: 1 },
    ],
    wordLists: [
      { name: "First words", words: ["CAT", "SAT", "TEA", "ACE", "COT", "DOG"] },
      { name: "Animals", words: ["CAT", "DOG", "GOAT", "DOE", "COD"] },
    ],
    activeList: 0,
    settings: { mode: "spelling", wordLengthMin: 3, wordLengthMax: 4, hintsEnabled: true, pace: "normal" },
    focusLetters: ["D", "F"],
    summary: ({ sessions }) =>
      `Aisha practised ${sessions} times this week and is now confident with C, A and T. ` +
      `She still mixes up D and F, which are mirror images: D is dots 1-4-5 and F is dots 1-2-4. ` +
      `Try the "D or F?" drill for 5 minutes a day.`,
  },
  {
    child: { id: "ethan", name: "Ethan", age: 6, avatarColor: "#0f766e" },
    seed: 11,
    accuracyStart: 0.41,
    accuracyEnd: 0.67,
    skipDays: [5, 6, 9, 13, 14, 19],
    minutes: [5, 10],
    wordsPerDay: [0, 1],
    letters: { A: 0.91, C: 0.8, T: 0.72, O: 0.63, S: 0.58, D: 0.55, F: 0.5, E: 0.38, I: 0.34, G: null },
    attempts: [18, 40],
    confusions: [
      { expected: "E", placed: "I", count: 11 },
      { expected: "I", placed: "E", count: 8 },
      { expected: "F", placed: "D", count: 4 },
      { expected: "E", placed: "O", count: 3 },
      { expected: "T", placed: "S", count: 2 },
    ],
    wordLists: [{ name: "Short words", words: ["AT", "IT", "IS", "SIT", "SAT", "CAT"] }],
    activeList: 0,
    settings: { mode: "spelling", wordLengthMin: 2, wordLengthMax: 3, hintsEnabled: true, pace: "slow" },
    focusLetters: ["E", "I"],
    summary: ({ sessions, avgMinutes }) =>
      `Ethan practised ${sessions} times this week in short sessions of about ${avgMinutes} minutes, ` +
      `which is just right at age 6. He knows A well and is getting there with C and T. ` +
      `E and I are still tricky because they are mirror images: E is dots 1-5 and I is dots 2-4. ` +
      `Keep hints on and add a few "E or I?" letter drills.`,
  },
  {
    child: { id: "mei-ling", name: "Mei Ling", age: 9, avatarColor: "#be123c" },
    seed: 23,
    accuracyStart: 0.76,
    accuracyEnd: 0.93,
    skipDays: [2, 8, 15],
    minutes: [12, 22],
    wordsPerDay: [1, 3],
    letters: { A: 0.99, C: 0.97, T: 0.74, D: 0.95, O: 0.86, G: 0.94, F: 0.93, S: 0.58, E: 0.88, I: 0.92 },
    attempts: [55, 90],
    confusions: [
      { expected: "S", placed: "T", count: 7 },
      { expected: "E", placed: "O", count: 4 },
      { expected: "T", placed: "S", count: 3 },
      { expected: "G", placed: "D", count: 1 },
    ],
    wordLists: [
      { name: "Five-letter challenge", words: ["GOATS", "CODES", "FEAST", "DATES", "FACES"] },
      { name: "Story words", words: ["DOG", "CAT", "GATE", "SOFA", "SEA", "BOAT"] },
    ],
    activeList: 0,
    settings: { mode: "spelling", wordLengthMin: 3, wordLengthMax: 5, hintsEnabled: false, pace: "fast" },
    focusLetters: ["S", "T"],
    summary: ({ sessions, accuracy }) =>
      `Mei Ling practised ${sessions} times this week with ${accuracy}% accuracy and is now spelling ` +
      `five-letter words like GOATS and FEAST. Her one slip is S and T: T is S with one extra dot, dot 5. ` +
      `A quick "count the dots" warm-up before each session should help.`,
  },
];

function between(rand: () => number, [lo, hi]: [number, number]) {
  return Math.round(lo + rand() * (hi - lo));
}

export function defaultSettings(childId: string): PracticeSettings {
  return {
    childId,
    mode: "spelling",
    wordLengthMin: 2,
    wordLengthMax: 3,
    hintsEnabled: true,
    pace: "normal",
    activeWordListId: null,
  };
}

export function createSeedDb(): MockDb {
  const db: MockDb = {
    version: MOCK_DB_VERSION,
    children: [],
    letterStats: {},
    confusions: {},
    progress: {},
    summaries: {},
    wordLists: [],
    settings: {},
  };

  for (const p of PROFILES) {
    const rand = mulberry32(p.seed);
    const id = p.child.id;
    db.children.push({ ...p.child, createdAt: new Date(`${daysAgoISO(HISTORY_DAYS + 4)}T10:00:00`).toISOString() });

    // Daily progress: upward accuracy trend with noise, plus a few days off.
    const progress: DailyProgress[] = [];
    for (let ago = HISTORY_DAYS - 1; ago >= 0; ago--) {
      const date = daysAgoISO(ago);
      if (p.skipDays.includes(ago)) {
        progress.push({ date, minutesPracticed: 0, accuracy: 0, wordsMastered: 0 });
        continue;
      }
      const t = (HISTORY_DAYS - 1 - ago) / (HISTORY_DAYS - 1);
      const noise = (rand() - 0.5) * 0.12;
      const accuracy = Math.min(0.98, Math.max(0.2, p.accuracyStart + (p.accuracyEnd - p.accuracyStart) * t + noise));
      progress.push({
        date,
        minutesPracticed: between(rand, p.minutes),
        accuracy: Math.round(accuracy * 100) / 100,
        wordsMastered: between(rand, p.wordsPerDay),
      });
    }
    db.progress[id] = progress;

    // Letter stats for every tile letter.
    const practisedDays = progress.filter((d) => d.minutesPracticed > 0).map((d) => d.date);
    const recent = practisedDays.slice(-5);
    db.letterStats[id] = AVAILABLE_LETTERS.map((letter) => {
      const acc = p.letters[letter];
      if (acc == null) return { letter, attempts: 0, correct: 0, lastPracticed: null };
      const attempts = between(rand, p.attempts);
      return {
        letter,
        attempts,
        correct: Math.round(attempts * acc),
        lastPracticed: recent[Math.floor(rand() * recent.length)] ?? null,
      };
    });

    db.confusions[id] = p.confusions.map((c) => ({ ...c }));

    // Word lists and settings.
    const listIds: string[] = [];
    p.wordLists.forEach((wl, i) => {
      const listId = `${id}-list-${i + 1}`;
      listIds.push(listId);
      db.wordLists.push({ id: listId, childId: id, name: wl.name, words: [...wl.words] });
    });
    db.settings[id] = {
      childId: id,
      ...p.settings,
      activeWordListId: p.activeList == null ? null : listIds[p.activeList],
    };

    // AI summary, templated from the seeded numbers so it matches the dashboard.
    const week = progress.slice(-7).filter((d) => d.minutesPracticed > 0);
    const weekMinutes = week.reduce((s, d) => s + d.minutesPracticed, 0);
    const weekAccuracy = week.reduce((s, d) => s + d.accuracy * d.minutesPracticed, 0) / Math.max(1, weekMinutes);
    db.summaries[id] = {
      childId: id,
      generatedAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
      text: p.summary({
        sessions: week.length,
        avgMinutes: Math.round(weekMinutes / Math.max(1, week.length)),
        accuracy: Math.round(weekAccuracy * 100),
      }),
      focusLetters: p.focusLetters,
    };
  }

  return db;
}

/** Empty 21-day history for a newly added child. */
export function emptyProgress(): DailyProgress[] {
  const out: DailyProgress[] = [];
  for (let ago = HISTORY_DAYS - 1; ago >= 0; ago--) {
    out.push({ date: daysAgoISO(ago), minutesPracticed: 0, accuracy: 0, wordsMastered: 0 });
  }
  return out;
}

/** Words the mock guide falls back to when a child has no active word list. */
export const FALLBACK_WORDS = ["CAT", "DOG", "SAT", "FIG", "TEA", "COD", "GOAT", "SOFA", "IDEA", "GOATS", "AT", "IT", "IS", "GO", "TO"];
