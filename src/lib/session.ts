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

export const MODE_LABELS: Record<SessionMode, string> = {
  spelling: "Spelling",
  letter_drill: "Letter drill",
  story: "Story",
};

export const MODE_DESCRIPTIONS: Record<SessionMode, string> = {
  spelling: "The guide asks for a word and the child spells it with tiles.",
  letter_drill: "One letter at a time, great for letters that get mixed up.",
  story: "Words are woven into a short spoken story.",
};

export const MODES: SessionMode[] = ["spelling", "letter_drill", "story"];
