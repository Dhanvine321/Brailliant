import type { LiveSession, SessionEvent, SessionMode } from "../api/types";

/** Apply one event to a session snapshot. Pure, so the UI can be driven by the event stream alone. */
export function applySessionEvent(session: LiveSession, event: SessionEvent): LiveSession {
  const next: LiveSession = { ...session, events: [...session.events, event] };
  switch (event.type) {
    case "challenge":
      next.currentWord = event.word;
      break;
    case "tiles_changed":
      next.slots = [...event.slots];
      break;
    case "result":
      next.score = {
        correct: session.score.correct + (event.correct ? 1 : 0),
        total: session.score.total + 1,
      };
      break;
    case "status":
      next.status = event.status;
      break;
    case "score":
      next.scores = { letters: event.letters, words: event.words };
      break;
  }
  return next;
}

/** "CAF", with "_" for an empty slot before the last tile. */
export function slotsToPlaced(slots: (string | null)[]): string {
  let last = -1;
  slots.forEach((s, i) => {
    if (s != null) last = i;
  });
  return slots
    .slice(0, last + 1)
    .map((s) => s ?? "_")
    .join("");
}

type ResultEvent = Extract<SessionEvent, { type: "result" }>;

/** The latest result, as long as the tray hasn't changed and no new challenge has started since. */
export function activeResult(events: SessionEvent[]): ResultEvent | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === "result") return e;
    if (e.type === "tiles_changed" || e.type === "challenge") return null;
  }
  return null;
}

/** The last thing the guide said (a challenge or feedback line). */
export function lastGuideLine(events: SessionEvent[]): { text: string; kind: "challenge" | "correct" | "incorrect" } | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === "challenge") return { text: e.spokenText, kind: "challenge" };
    if (e.type === "result") return { text: e.feedbackText, kind: e.correct ? "correct" : "incorrect" };
  }
  return null;
}

export type SlotState = "empty" | "filled" | "right" | "wrong" | "missing" | "extra" | "unused";

/** How each tray slot should look, given the challenge word and (optionally) a result to show. */
export function slotStates(
  slots: (string | null)[],
  word: string | null,
  result: ResultEvent | null,
): SlotState[] {
  return slots.map((tile, i) => {
    const inWord = word != null && i < word.length;
    if (!result || !word) {
      // The guide checks each touch, so a tile that matches the word is already right.
      if (tile && inWord && tile === word[i]) return "right";
      if (tile) return "filled";
      return word != null && !inWord ? "unused" : "empty";
    }
    // A wrong-letter result only judges the touches so far; later slots are still to come.
    if (!result.correct && i >= result.placed.length) return inWord ? "empty" : "unused";
    if (inWord) {
      if (!tile) return "missing";
      return tile === word[i] ? "right" : "wrong";
    }
    return tile ? "extra" : "unused";
  });
}

export const MODE_LABELS: Record<SessionMode, string> = {
  spelling: "Words",
  letter_drill: "Letters",
  sentence: "Sentences",
};

export const MODE_DESCRIPTIONS: Record<SessionMode, string> = {
  spelling: "The guide asks for a word and the child spells it with tiles.",
  letter_drill: "One letter at a time, great for letters that get mixed up.",
  sentence: "The guide reads a short sentence, then the child spells it one word at a time. Spaces are skipped.",
};

export const MODES: SessionMode[] = ["spelling", "letter_drill", "sentence"];

/** "The hen sat on a nest." from ["THE", "HEN", "SAT", "ON", "A", "NEST"]. */
export function sentenceText(words: string[]): string {
  const text = words.map((w, i) => (w === "I" ? w : i === 0 ? w[0] + w.slice(1).toLowerCase() : w.toLowerCase())).join(" ");
  return `${text}.`;
}

/** The sentence in play and which word the child is on, from the latest challenge. */
export function currentSentence(events: SessionEvent[]): { words: string[]; index: number } | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.type === "challenge") return e.sentence ? { words: e.sentence, index: e.wordIndex ?? 0 } : null;
  }
  return null;
}
