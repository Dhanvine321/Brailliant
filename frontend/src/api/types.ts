// What the frontend needs from the backend. Not a final contract: keep these easy to change.

export type Child = {
  id: string;
  name: string;
  age: number;
  avatarColor: string;
  createdAt: string; // ISO timestamp
};

export type ChildInput = Pick<Child, "name" | "age" | "avatarColor">;

export type LetterStat = {
  letter: string;
  attempts: number;
  correct: number;
  lastPracticed: string | null; // ISO date (YYYY-MM-DD)
};

/** The child placed `placed` when `expected` was asked. */
export type ConfusionPair = { expected: string; placed: string; count: number };

export type DailyProgress = {
  date: string; // YYYY-MM-DD
  minutesPracticed: number;
  /** 0..1. Meaningless when minutesPracticed is 0. */
  accuracy: number;
  /** New words mastered on that day. */
  wordsMastered: number;
};

/** AI-written by the backend. */
export type ParentSummary = {
  childId: string;
  generatedAt: string;
  text: string;
  focusLetters: string[];
};

export type WordList = { id: string; childId: string; name: string; words: string[] };

/** A word list without an id is created; with an id it is updated. */
export type WordListInput = Omit<WordList, "id"> & { id?: string };

/** sentence: the guide reads a short sentence, then the child spells it one word at a time (spaces are skipped). */
export type SessionMode = "spelling" | "letter_drill" | "sentence";

export type Pace = "slow" | "normal" | "fast";

/**
 * comfort: the guide targets the letters the child gets wrong or finds hard.
 * difficult: the guide favours letters with more dots, so the work stretches the child.
 */
export type Difficulty = "comfort" | "difficult";

export type PracticeSettings = {
  childId: string;
  mode: SessionMode;
  wordLengthMin: number; // 1..traySlots
  wordLengthMax: number; // 1..traySlots
  hintsEnabled: boolean;
  pace: Pace;
  difficulty: Difficulty;
  activeWordListId: string | null;
};

export type SessionStatus = "idle" | "running" | "paused" | "ended";

export type SessionEvent =
  | {
      type: "challenge";
      at: string;
      word: string;
      spokenText: string;
      /** Sentence mode only: every word of the sentence, and which one `word` is. */
      sentence?: string[];
      wordIndex?: number;
    }
  | { type: "tiles_changed"; at: string; slots: (string | null)[] } // length traySlots
  | { type: "result"; at: string; word: string; placed: string; correct: boolean; feedbackText: string }
  | { type: "status"; at: string; status: SessionStatus }
  /** Backend only: the separate letter and word scores after each touch. */
  | { type: "score"; at: string; letters: Score; words: Score };

export type Score = { correct: number; total: number };

/**
 * letters: every touch counts; correct when it was the right block.
 * words: every finished word counts; correct when it was spelled with no mistakes.
 */
export type SessionScores = { letters: Score; words: Score };

export type LiveSession = {
  id: string;
  childId: string;
  mode: SessionMode;
  status: SessionStatus;
  startedAt: string;
  currentWord: string | null;
  slots: (string | null)[];
  score: { correct: number; total: number };
  /** Separate letter and word scores, when the backend sends them (the mock doesn't). */
  scores?: SessionScores;
  events: SessionEvent[];
};

/** Which letters physically exist as tiles, and how many slots the tray has. Comes from the backend. */
export type TrayConfig = {
  availableLetters: string[];
  traySlots: number;
};

export type SimulateTilesOptions = {
  /** Ask the guide to check the tray now, even if the word is not complete. */
  submit?: boolean;
};

export interface Api {
  getTrayConfig(): Promise<TrayConfig>;

  listChildren(): Promise<Child[]>;
  createChild(input: ChildInput): Promise<Child>;
  updateChild(id: string, patch: Partial<ChildInput>): Promise<Child>;
  deleteChild(id: string): Promise<void>;

  getLetterStats(childId: string): Promise<LetterStat[]>;
  getConfusionPairs(childId: string): Promise<ConfusionPair[]>;
  getProgress(childId: string, days: number): Promise<DailyProgress[]>;
  getParentSummary(childId: string): Promise<ParentSummary | null>;

  listWordLists(childId: string): Promise<WordList[]>;
  saveWordList(list: WordListInput): Promise<WordList>;
  deleteWordList(id: string): Promise<void>;

  getSettings(childId: string): Promise<PracticeSettings>;
  saveSettings(settings: PracticeSettings): Promise<PracticeSettings>;

  startSession(childId: string, mode: SessionMode): Promise<LiveSession>;
  stopSession(sessionId: string): Promise<LiveSession>;
  getLiveSession(childId: string): Promise<LiveSession | null>;
  /** Returns an unsubscribe function. Hides whether the backend uses WebSocket, SSE or polling. */
  subscribeToSession(sessionId: string, onEvent: (event: SessionEvent) => void): () => void;
  /** Demo fallback: inject tiles as if the hardware tray had read them. */
  simulateTiles(sessionId: string, slots: (string | null)[], options?: SimulateTilesOptions): Promise<void>;

  /** Demo only: restore the seeded mock data. */
  resetDemoData(): Promise<void>;
}
