// What the mock guide "says". The real backend writes and speaks these lines; the mock builds
// realistic braille feedback from the BRAILLE table so the demo sounds right.
import type { SessionMode } from "./types";
import { areMirrorImages, dotsFor, dotsPhrase, formatDots } from "../lib/braille";
import { sentenceText } from "../lib/session";

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function spellOut(word: string): string {
  return word.split("").join(", ");
}

function whyConfusing(expected: string, placed: string): string {
  if (areMirrorImages(expected, placed)) return " They're mirror images, so check which side the dots are on.";
  const de = dotsFor(expected);
  const dp = dotsFor(placed);
  const extra = dp.filter((d) => !de.includes(d));
  const missing = de.filter((d) => !dp.includes(d));
  if (extra.length === 1 && missing.length === 0) return ` ${placed} has one extra dot, dot ${extra[0]}.`;
  if (missing.length === 1 && extra.length === 0) return ` ${placed} is missing dot ${missing[0]}.`;
  return "";
}

type SentenceContext = { words: string[]; index: number };

export function challengeText(opts: {
  word: string;
  mode: SessionMode;
  hints: boolean;
  childName: string;
  isFirst: boolean;
  sentence?: SentenceContext;
}): string {
  const { word, mode, hints, childName, isFirst, sentence } = opts;
  const hello = isFirst ? `Hi ${childName}! Let's play Braille Blocks. ` : "";

  if (mode === "letter_drill") {
    const hint = hints ? ` ${word} is ${dotsPhrase(dotsFor(word))}.` : "";
    return `${hello}Find the letter ${word}.${hint} Put it in the first slot.`;
  }

  const hint = !hints
    ? ""
    : word.length === 1
      ? ` It's just one tile: ${word}, ${dotsPhrase(dotsFor(word))}.`
      : ` The first letter is ${word[0]}, ${dotsPhrase(dotsFor(word[0]))}.`;

  if (mode === "sentence" && sentence) {
    if (sentence.index === 0) {
      return (
        `${hello}Listen to this sentence: ${sentenceText(sentence.words)} Say it with me! ` +
        `Now let's spell it one word at a time. The first word is ${word}.${hint}`
      );
    }
    return `Word ${sentence.index + 1} of ${sentence.words.length}: ${word}.${hint}`;
  }
  return `${hello}Spell ${word}. Say it with me: ${spellOut(word)}!${hint}`;
}

export function nextWordText(): string {
  return pick(["Here comes the next one.", "Ready for another?", "Let's keep going."]);
}

/**
 * Feedback for one check of the tray.
 * `slots` is the full tray (null = empty slot). `finalAttempt` means the guide moves on after this.
 */
export function feedbackText(opts: {
  word: string;
  slots: (string | null)[];
  correct: boolean;
  finalAttempt: boolean;
  sentence?: SentenceContext;
}): string {
  const { word, slots, correct, finalAttempt, sentence } = opts;
  const lastInSentence = sentence != null && sentence.index === sentence.words.length - 1;

  if (correct && sentence) {
    const praise = pick([`Yes, ${word}!`, `${word}, that's right!`, `Perfect, ${word}!`]);
    return lastInSentence
      ? `${praise} You spelled the whole sentence: ${sentenceText(sentence.words)} Amazing work!`
      : `${praise} On to the next word.`;
  }

  if (correct) {
    if (word.length === 1) {
      return pick([
        `Yes! That's ${word}, ${dotsPhrase(dotsFor(word))}. Well done!`,
        `You found ${word}! Brilliant!`,
      ]);
    }
    return pick([
      `Yes! ${spellOut(word)} spells ${word}. Brilliant work!`,
      `You did it! Every tile is right. That's ${word}!`,
      `Perfect! ${word}, spelled ${spellOut(word)}. High five!`,
    ]);
  }

  const outro = !finalAttempt
    ? " Try again!"
    : sentence
      ? lastInSentence
        ? ` That was a tricky one. The whole sentence was: ${sentenceText(sentence.words)}`
        : " That was a tricky one. Let's go on to the next word."
      : ` That was a tricky one. Let's try a different ${word.length === 1 ? "letter" : "word"}.`;

  const filled = slots.filter((s): s is string => s != null);
  const lastFilled = slots.reduce((last, s, i) => (s != null ? i : last), -1);

  if (filled.length === 0) {
    return `The tray is empty. Let's find the tiles for ${word}.`;
  }

  // A gap before the last tile.
  const gap = slots.findIndex((s, i) => s == null && i < lastFilled);
  if (gap !== -1 && gap < word.length) {
    return `There's a gap in slot ${gap + 1}. Slide the tiles together, starting from the left.${outro}`;
  }

  if (lastFilled + 1 > word.length) {
    const extra = lastFilled + 1 - word.length;
    return `${word} only needs ${word.length} ${word.length === 1 ? "tile" : "tiles"}. Take out the extra ${extra === 1 ? "tile" : `${extra} tiles`} on the right.${outro}`;
  }

  // First wrong letter, explained in braille terms.
  const wrong: number[] = [];
  for (let i = 0; i < word.length; i++) {
    if (slots[i] != null && slots[i] !== word[i]) wrong.push(i);
  }

  if (wrong.length > 0) {
    const i = wrong[0];
    const expected = word[i];
    const placed = slots[i] as string;
    const lead = word.length === 1 ? `That's ${placed}` : `The ${ORDINALS[i]} tile is ${placed}`;
    const target = word.length === 1 ? `${expected} is` : `${word} needs ${expected},`;
    const detail =
      `${lead}, dots ${formatDots(dotsFor(placed))}. ${target} dots ${formatDots(dotsFor(expected))}.` +
      whyConfusing(expected, placed);
    const more = wrong.length > 1 ? ` One more tile needs a look too.` : "";
    return `${pick(["Nearly!", "So close!", "Good try!"])} ${detail}${more}${outro}`;
  }

  // Right so far, but not finished.
  const missing = word.length - filled.length;
  const next = word[filled.length];
  return (
    `Good start! ${word} has ${word.length} letters and you've placed ${filled.length}. ` +
    `${missing === 1 ? "One more to go" : `${missing} more to go`}: the next letter is ${next}, ${dotsPhrase(dotsFor(next))}.` +
    (finalAttempt ? outro : "")
  );
}
