export type WordCheck = {
  word: string;
  /** Plain-language problems; empty means the word can be spelled with the tray. */
  errors: string[];
  /** Letters in the word that have no physical tile yet. */
  missingLetters: string[];
};

export function normalizeWord(raw: string): string {
  return raw.trim().toUpperCase();
}

export function checkWord(raw: string, availableLetters: string[], traySlots: number): WordCheck {
  const word = normalizeWord(raw);
  const errors: string[] = [];
  if (!word) return { word, errors: ["Type a word first."], missingLetters: [] };
  if (!/^[A-Z]+$/.test(word)) errors.push("Use the letters A to Z only, with no spaces.");
  if (word.length > traySlots) errors.push(`Too long: the tray has ${traySlots} slots.`);
  const available = new Set(availableLetters);
  const missingLetters = [...new Set(word.replace(/[^A-Z]/g, "").split(""))].filter((l) => !available.has(l));
  if (missingLetters.length > 0) {
    errors.push(`No tile yet for ${listLetters(missingLetters)}.`);
  }
  return { word, errors, missingLetters };
}

/** "D", "D and F", "D, F and G" */
export function listLetters(letters: string[]): string {
  if (letters.length <= 1) return letters.join("");
  return `${letters.slice(0, -1).join(", ")} and ${letters[letters.length - 1]}`;
}

/** Common short words, used to suggest practice words for a letter pair. Duplicates are dropped. */
const WORD_BANK = [...new Set([
  "AT", "IT", "IS", "GO", "TO", "DO", "SO", "OF", "IF", "AS",
  "CAT", "DOG", "SAT", "FIG", "FOG", "FAD", "FED", "DIG", "DOT", "COD", "COT", "TEA", "SEA", "SIT",
  "SET", "SAD", "TOE", "DOE", "AGE", "ICE", "ACE", "FIT", "FAT", "GOT", "GET", "TIE", "FOE", "GOD",
  "IDEA", "GOAT", "SOFA", "GATE", "DATE", "FACE", "CODE", "DOGS", "CATS", "FIGS", "DIET", "EDIT",
  "TIDE", "SIDE", "FADE", "TOAD", "DICE", "FEAST", "GOATS", "CODES", "DATES", "FACES", "TOADS",
  "IN", "ON", "NO", "AN", "OR", "RAT", "RAN", "TAN", "TEN", "TIN", "NET", "NOT", "TON", "ONE", "EAR",
  "ARE", "AIR", "ART", "SIR", "SON", "NOR", "OAR", "ORE", "ANT", "RAIN", "STAR", "STIR", "REST", "ROSE",
  "NOSE", "NOTE", "TONE", "SORT", "TIRE", "RISE", "TEAR", "NEAR", "RENT", "NEST", "SEAT", "EAST", "ANTS",
  "IRON", "INTO", "TOES", "TIES", "STONE", "STORE", "TRAIN", "STAIN", "NOISE", "RAISE", "STARE", "SNORE",
  "ROAST", "TENOR", "SIREN", "RINSE", "STAIR", "SAINT", "SATIN",
  "HE", "HI", "OH", "THE", "SHE", "HIS", "HAS", "HOT", "HIT", "HOSE", "SHOE", "SHOT", "SHIN", "THIS",
  "THEN", "THAN", "THIN", "HINT", "HATS", "HENS", "SHINE", "THOSE", "HASTE", "HOIST",
  "BAT", "BED", "HAT", "HEN", "JAM", "JET", "MAP", "SUN", "PIG", "RUN", "BOX", "LOG", "NET", "KEY",
  "WEB", "VAN", "YES", "ZIP", "QUIZ",
])];

/** Single letters first, then real words that use either letter and can be spelled with the tray. */
export function suggestWordsForPair(a: string, b: string, availableLetters: string[], traySlots: number): string[] {
  const words = WORD_BANK.filter(
    (w) => (w.includes(a) || w.includes(b)) && checkWord(w, availableLetters, traySlots).errors.length === 0,
  );
  const withA = words.filter((w) => w.includes(a) && !w.includes(b));
  const withB = words.filter((w) => w.includes(b) && !w.includes(a));
  const both = words.filter((w) => w.includes(a) && w.includes(b));
  // Alternate so the child keeps switching between the two letters.
  const mixed: string[] = [];
  for (let i = 0; i < Math.max(withA.length, withB.length); i++) {
    if (withA[i]) mixed.push(withA[i]);
    if (withB[i]) mixed.push(withB[i]);
  }
  return [a, b, ...both, ...mixed].slice(0, 10);
}
