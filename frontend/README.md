# Braille Blocks: Parent App

The parent and teacher web app for Braille Blocks, an AI braille tutor for blind children (SUTD What The Hack 2026). See `CLAUDE.md` for the full brief.

## Run it

Needs Node.js 20 or newer.

```powershell
npm install
npm run dev
```

Then open http://localhost:5173. Designed for laptop screens 1280 to 1920px wide.

## Mock backend

`.env` sets `VITE_USE_MOCKS=true`, so the app runs on the in-memory mock in `src/api/mock.ts` (seeded with Aisha, Ethan and Mei Ling). Changes are kept in the browser's localStorage; use **Practice settings → Reset demo data** to start fresh.

To connect the real backend, implement `src/api/real.ts` and set `VITE_USE_MOCKS=false`. Nothing outside `src/api/` needs to change.

Mock-only helpers: add `?mockError` to any address to see error states, or `?mockSlow` for 2-second loading states.

## Demo script

1. Overview: the summary, letter grid and Aisha's E/I mix-up (mirror images).
2. Start a session, then spell the word with the keyboard (letters place tiles, Backspace removes, Enter checks). Try a wrong tile first to hear the braille feedback.
3. Back to the Overview: minutes, words mastered and letter attempts have updated.
4. Switch to Mei Ling and start a **Sentence** session: the guide reads a short sentence, then she spells it one word at a time.
