# Braille Blocks: Parent App (Frontend)

## What this project is

Braille Blocks is an AI braille tutor for blind children, built for SUTD What The Hack 2026 (Human Centred AI category).

- A child places 3D-printed braille letter tiles into a tray with **5 slots**. An ESP32 reads which tile is in each slot.
- The **backend** (built separately by a teammate) runs the game: it speaks the challenges ("Spell CAT"), checks answers, explains mistakes in braille terms ("That's D, dots 1-4-5. F is dots 1-2-4."), plays all sounds, and tracks which letters the child confuses.
- **This repo is the frontend only**: a web app for parents (and braille teachers) to manage children, start sessions, adjust practice and see where each child is struggling.

The frontend does **not** play any audio. All sound and voice is handled by the backend.

## Hard rules

- **frontend-design skill:** Use it for typography, spacing and visual polish. Where it conflicts with this file, this file wins: keep the calm, clean style and every accessibility rule below.
- **Mock data only for now.** The backend API isn't defined yet. Every data call goes through `src/api/`, so swapping mocks for real calls later touches only that folder. Components never import mock data directly.
- **No copyrighted characters.** The child's audio experience uses a call-and-response style, but this app must not use Dora the Explorer (or any other existing character's) names, images, colours-as-branding or audio.
- **Laptop only.** Design for 1280–1920px wide screens. No mobile layouts needed.
- **No auth.** Assume one logged-in parent or teacher.
- Commit after each build step below, with a clear message.

## Stack

- React + Vite + TypeScript
- Tailwind CSS
- react-router-dom for pages
- Recharts for charts
- lucide-react for icons
- State: React context + hooks. No Redux.

## Look and feel

Calm, clean and trustworthy, like a good health or education dashboard. Use lots of white space, one soft accent colour, rounded cards and readable type (16px base). Playful touches (small animations, a gentle celebration on correct answers) go **only** in the Live Session view.

### Accessibility (important, and the judges will notice)

Many parents of blind children are themselves blind or low-vision, so the parent app must work with a screen reader.

- Use semantic HTML (headings in order, `<button>` for buttons, `<table>` for tabular data), and make everything reachable by keyboard with visible focus rings.
- Meet WCAG AA contrast. Never use colour alone to carry meaning: pair it with text or an icon.
- Every braille cell needs an accessible label, e.g. `aria-label="Letter D, dots 1, 4, 5"`.
- Every chart has a "View as table" toggle with the same data.
- Announce live session updates with an `aria-live="polite"` region.

## Braille reference

Each cell has 6 dots: 1-2-3 down the left column, 4-5-6 down the right.

```ts
export const BRAILLE: Record<string, number[]> = {
  A:[1], B:[1,2], C:[1,4], D:[1,4,5], E:[1,5], F:[1,2,4], G:[1,2,4,5],
  H:[1,2,5], I:[2,4], J:[2,4,5], K:[1,3], L:[1,2,3], M:[1,3,4],
  N:[1,3,4,5], O:[1,3,5], P:[1,2,3,4], Q:[1,2,3,4,5], R:[1,2,3,5],
  S:[2,3,4], T:[2,3,4,5], U:[1,3,6], V:[1,2,3,6], W:[2,4,5,6],
  X:[1,3,4,6], Y:[1,3,4,5,6], Z:[1,3,5,6],
};
```

Build a reusable `<BrailleCell letter="D" size="sm|md|lg" highlightDots={[2]} />` SVG component. Raised dots are filled and absent dots are faint outlines. `highlightDots` marks the dots that differ in a confusion pair.

The set of letters that physically exist as tiles is **configurable** (it comes from the backend later). Mock it as a constant, e.g. `AVAILABLE_LETTERS = ["C","A","T","D","O","G","F","S","E","I"]`, and the tray size as `TRAY_SLOTS = 5`.

## Data types (`src/api/types.ts`)

These types define what the frontend needs. They are not a final backend contract, so keep them easy to change.

```ts
type Child = { id: string; name: string; age: number; avatarColor: string; createdAt: string };

type LetterStat = { letter: string; attempts: number; correct: number; lastPracticed: string | null };

type ConfusionPair = { expected: string; placed: string; count: number }; // child placed `placed` when `expected` was asked

type DailyProgress = { date: string; minutesPracticed: number; accuracy: number; wordsMastered: number };

type ParentSummary = { childId: string; generatedAt: string; text: string; focusLetters: string[] }; // AI-written by backend

type WordList = { id: string; childId: string; name: string; words: string[] };

// sentence: the guide reads a short sentence aloud, then the child spells it one word at a time (spaces are skipped)
type SessionMode = "spelling" | "letter_drill" | "sentence";

type PracticeSettings = {
  childId: string;
  mode: SessionMode;
  wordLengthMin: number;   // 1..TRAY_SLOTS
  wordLengthMax: number;   // 1..TRAY_SLOTS
  hintsEnabled: boolean;
  pace: "slow" | "normal" | "fast";
  activeWordListId: string | null;
};

type SessionStatus = "idle" | "running" | "paused" | "ended";

type SessionEvent =
  | { type: "challenge"; at: string; word: string; spokenText: string;
      sentence?: string[]; wordIndex?: number }   // sentence mode only: all the words, and which one `word` is
  | { type: "tiles_changed"; at: string; slots: (string | null)[] }   // length TRAY_SLOTS
  | { type: "result"; at: string; word: string; placed: string; correct: boolean; feedbackText: string }
  | { type: "status"; at: string; status: SessionStatus };

type LiveSession = {
  id: string; childId: string; mode: SessionMode; status: SessionStatus;
  startedAt: string; currentWord: string | null; slots: (string | null)[];
  score: { correct: number; total: number }; events: SessionEvent[];
};
```

## API layer (`src/api/`)

- `client.ts` exports one `api` object with async functions. Pages and components only ever call these:
  - `listChildren()`, `createChild()`, `updateChild()`, `deleteChild()`
  - `getLetterStats(childId)`, `getConfusionPairs(childId)`, `getProgress(childId, days)`, `getParentSummary(childId)`
  - `listWordLists(childId)`, `saveWordList()`, `deleteWordList()`
  - `getSettings(childId)`, `saveSettings()`
  - `startSession(childId, mode)`, `stopSession(sessionId)`, `getLiveSession(childId)`
  - `subscribeToSession(sessionId, onEvent): () => void` returns an unsubscribe function. (The backend may later use WebSocket, SSE or polling. Hide that choice behind this function.)
  - `simulateTiles(sessionId, slots)` is for the tile simulator.
- `mock.ts` implements the same interface with an in-memory store, ~300ms fake latency, and a fake session engine. It emits a `challenge`, waits for `tiles_changed`, then emits a `result` with realistic braille feedback text built from `BRAILLE`.
- Switch with `VITE_USE_MOCKS=true` in `.env`. A `real.ts` stub throws "not implemented" for now.

### Mock data (make it believable for the demo)

- 3 children, e.g. "Aisha, 7", "Ethan, 6" and "Mei Ling, 9", each with 21 days of history.
- Seed **realistic confusions**. Beginners mix up mirror-image cells, so use pairs like D↔F (1-4-5 vs 1-2-4), E↔I (1-5 vs 2-4) and H↔J. Give each child a clearly different weak spot so switching profiles visibly changes the dashboard.
- Show an upward accuracy trend with some noise, plus a few days with no practice.
- Write a plausible AI summary per child, e.g. *"Aisha practised 4 times this week and is now confident with C, A and T. She still mixes up D and F, which are mirror images. Try the 'D or F?' drill for 5 minutes a day."*
- Add a "Reset demo data" action in Settings.

## Pages and layout

App shell: a left sidebar with nav, and a top bar with a **child switcher** (avatar + name dropdown, plus "Add child"). The selected child is kept in context and in the URL (`/child/:childId/...`).

1. **Overview** (`/child/:id`)
   - AI summary card at the top, with the focus letters shown as small braille cells.
   - KPI row: practice minutes this week, overall accuracy, words mastered, current streak.
   - **Progress over time**: a line chart of accuracy and a bar chart of minutes practised, with a 7/14/21-day toggle and a table view.
   - **Letter accuracy grid**: A–Z tiles, each showing the letter, a small braille cell and the accuracy %, coloured on a red→amber→green scale, plus a text label ("Needs practice", "Getting there" or "Confident"). Letters not in `AVAILABLE_LETTERS` are greyed out and labelled "No tile yet". Clicking a letter opens a side panel with its attempts and last practised date.
   - **Confusion pairs**: the top 3–5 pairs ranked by count. Each shows the two braille cells side by side with the differing dots highlighted, plus the sentence "Placed F when asked for D — 9 times" and a "Practise this pair" button that pre-fills Settings.

2. **Live Session** (`/child/:id/session`)
   - Mode picker and a big Start/Stop button.
   - **Sentence mode:** the guide reads the whole sentence first, then goes word by word ("Word 2 of 6: HEN"). Show the full sentence above the current word, with spelled words ticked and the current word highlighted. The child's longest word-length setting limits the longest word in each sentence.
   - The current challenge word, shown large.
   - The **tray**: `TRAY_SLOTS` slots, each showing the placed tile's letter and braille cell, or empty. On a result, slots turn green or red with a short, gentle animation. Show a small confetti burst on correct words. This is the only playful spot in the app.
   - A **transcript feed** of what the guide said (`spokenText` / `feedbackText`) with timestamps, inside an `aria-live` region.
   - A running score.
   - The **tile simulator**, a collapsible panel ("Simulate tiles"): buttons for each available letter that place a tile in the next empty slot, plus Undo, Clear and Submit. Keyboard shortcuts let a typed letter place a tile, Backspace remove one and Enter submit. This is the demo fallback if hardware fails, so make it fast and obvious.
   - The layout should read well on a laptop that judges watch while someone spells with their eyes closed. Make the tray and transcript readable from 1–2 metres away.

3. **Practice Settings** (`/child/:id/settings`)
   - Difficulty: word length min/max (capped at `TRAY_SLOTS`), hints on/off and pace.
   - Default session mode.
   - **Word lists**: create, rename and delete lists, and add or remove words. Validate every word: max `TRAY_SLOTS` letters, and only letters in `AVAILABLE_LETTERS`. Show which letters are missing tiles. Mark one list as active.
   - Reset demo data.

4. **Children** (`/children`): add, edit or remove a child (name, age, avatar colour).

Every page needs empty, loading and error states.

## Build order (commit after each step)

1. Scaffold Vite + React + TS + Tailwind + router. Add `types.ts`, `BRAILLE`, the `api` interface and the full mock implementation with seed data.
2. App shell, child switcher and routing.
3. `<BrailleCell>` component and the Overview page (summary, KPIs, letter grid, confusion pairs, progress charts with table views).
4. Live Session page and the mock session engine, with the tile simulator and keyboard shortcuts.
5. Practice Settings and the Children page.
6. Polish: accessibility pass (keyboard-only walkthrough, labels, contrast), consistent spacing, and a demo run-through from Overview → Start session → spell 2 words with the simulator → back to Overview.

## What the frontend needs from the backend (for the integration step later)

When the backend exists, the integration should map these needs onto whatever endpoints the backend provides:

- CRUD for children, word lists and settings
- Per-child letter stats, confusion pairs, daily progress and the AI parent summary
- Start/stop a session and get the current session state
- A live stream of session events (challenge, tiles changed, result, status)
- An optional endpoint to inject simulated tiles for demo fallback
- The list of available tile letters and the tray size
