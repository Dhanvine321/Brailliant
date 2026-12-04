# Brailliant

An AI braille tutor for blind children, built for SUTD What The Hack 2026. Eight touch-sensitive braille blocks connect to a laptop; a playful voice guide asks for letters, words and sentences, answers every touch, and a parent app shows progress.

## Some pictures of our project

<p>
  <img src="readme_assets/pic4.jpeg" width="48%" alt="Brailliant picture 1" />
  <img src="readme_assets/pic2.jpeg" width="48%" alt="Brailliant picture 2" />
  <img src="readme_assets/pic1.jpeg" width="48%" alt="Brailliant picture 3" />
  <img src="readme_assets/pic3.jpeg" width="48%" alt="Brailliant picture 4" />
</p>

This repo holds the software side of the project: the frontend (parent app), the backend (tutor and voice) and the code that receives touches from the board. The ESP32-S3 firmware for the blocks is not included here; it lives in a separate repo.

| Folder | What's in it |
| --- | --- |
| `backend/` | The tutor: receives touches from the board, voice guide, practice sessions, scores, and the API for the parent app (Python) |
| `frontend/` | The parent and teacher web app (React) |

## The tutor

The tutor is a playful explorer: it stretches out letter names ("Deeeeee!"), sounds bouncy and cheerful, and keeps every line short. It asks for a letter, word or sentence, listens for which braille block the child touches, and answers each touch straight away. When the child is wrong, it says which dots the right letter has:

> "So close! That's A. O is dots 1, 3 and 5."

A word never moves on with a mistake in it: the guide waits for the right block. Letters the child gets wrong come up more often (comfort mode). When the session ends, the tutor prints the scores and which letters the child mixed up.

## Files

| File (in `backend/`) | What it does |
| --- | --- |
| `tutor.py` | Entry point: Bluetooth, USB or keyboard input, and the optional parent app API (`--serve`) |
| `session.py` | One practice session: picks what to ask, checks each touch, speaks, keeps scores, records results |
| `recommender.py` | Comfort and difficult choices, and the mode suggestion for each child |
| `bank.py` | Word and sentence lists, filtered to the letters on the blocks |
| `guide.py` | What the guide says (challenges, feedback, the "Deeeee" letter stretching) |
| `server.py` | HTTP API for the parent app (`frontend/`), with live session events over SSE |
| `store.py` | Saves letter accuracy and mix-ups per child to `data/store.json` (kept on this laptop) |
| `braille.py` | Braille dot table and the "how do these letters differ" explanation |
| `speech.py` | Voice (edge-tts, or Fish Audio / Kokoro with `--tts`), cached in `.tts_cache/` so repeated phrases play instantly |

## 1. Run the tutor, without the board

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate     Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
python tutor.py
```

Type a letter and press Enter to "touch" that block. There are no other keys, just like the hardware. Press Ctrl+C to stop. The first run needs internet, because edge-tts uses Microsoft's online voices. Every line the guide can say is downloaded in the background at startup and cached, so later runs reply instantly.

Options:

- `--voice en-US-AnaNeural` gives a higher, child's voice (squeakier). `--voice en-SG-LunaNeural` gives Singapore English. The default is `en-US-JennyNeural`, a clear, friendly adult voice.
- `--rate -20%` speaks slower than the playful default.
- `--tts fish` uses the Fish Audio voice, which is much more expressive (used for the demo). `--tts kokoro` runs Kokoro-82M on this laptop. See below.
- `--letters AEHINOST` sets which letters are on your blocks. The default is AEHINOST (E T A O I N S H).
- `--mute` prints the speech instead of playing it.

### More human voices (optional)

**Fish Audio S2.1 Pro, through OpenRouter: `--tts fish`.** An expressive, LLM-based neural text-to-speech model. Each line is given an emotion direction (excited for praise, gentle for "oops", playful for prompts), so it sounds like a real person cheering. Create an OpenRouter key at https://openrouter.ai/settings/keys and put it in `backend/.env` (this file is gitignored, never commit it):

```
OPENROUTER_API_KEY=your-key-here
```

```bash
python tutor.py --tts fish                  # voice hannah: friendly, teacher-like
python tutor.py --tts fish --voice gigi     # also: paula (articulate), laura (warm, calm), gigi (bubbly)
```

`--voice` also takes any voice id from fish.audio (the 32-character id in a voice page's link).

Each line is made the first time it's needed, then cached in `.tts_cache/` and plays instantly after that. If Fish is unavailable, the line is said with the edge voice instead, so the child never hears silence.

**Kokoro on this laptop: `--tts kokoro`.** Free and offline, but slow on a CPU (one line at a time, several minutes to make every line on the first run). Start Docker Desktop, then `docker start kokoro` (first time: `docker run -d --name kokoro -p 8880:8880 ghcr.io/remsky/kokoro-fastapi-cpu:latest`). Voices: af_heart (default), af_bella, af_nicole, af_sky.

`--rate -10%` slows any engine down.

### Modes and difficulty

- `--mode letter_drill` (default): one letter at a time.
- `--mode spelling`: whole words. The guide spells the word once, then answers each touch.
- `--mode sentence`: the guide reads a sentence, then the child spells each word in turn. Spaces are never tiles.
- `--difficulty comfort` (default): the guide keeps returning to the letters the child gets wrong or finds hard.
- `--difficulty difficult`: the guide favours letters with more dots.

Scores are kept separately: **letters** (every touch; right when it was the right block) and **words** (every finished word; right when it had no mistakes). The tutor also prints a suggested mode for the child when it starts, based on what it has recorded so far.

### Parent app

```bash
python tutor.py --serve        # starts the game and the API on http://127.0.0.1:8000/api
```

With `--serve` the tutor waits for the parent app to start a session (pick the child, mode and difficulty there). In another terminal, start the parent app (see [section 2](#2-the-parent-app) below). Starting a session in the app plays on the laptop speakers, and the board (or keyboard) plays the running session.

Children, daily progress, custom word lists and the demo reset are still served by the mock. Custom word lists don't reach sessions yet; sessions use the built-in word bank.

## 2. The parent app

The parent and teacher web app (React), in `frontend/`. It needs **Node 20.19 or newer** (22 LTS is fine).

```bash
cd frontend
npm install
npm run dev
```

Then open http://localhost:5173. It's designed for laptop screens 1280 to 1920px wide.

`frontend/.env` sets `VITE_USE_MOCKS=false`, so the app talks to the tutor (run `python tutor.py --serve` first). Set it to `true` to use the in-memory demo data in `src/api/mock.ts` instead (no backend, no voice). In mock mode, add `?mockError` to any address to see error states, or `?mockSlow` for 2-second loading states. **Practice settings → Reset demo data** starts fresh.

### Demo script

1. Overview: the summary, letter grid and Aisha's E/I mix-up (mirror images).
2. Start a session, then spell the word with the blocks (or the keyboard: letters place tiles, Backspace removes, Enter checks). Try a wrong tile first to hear the braille feedback.
3. Back to the Overview: minutes, words mastered and letter attempts have updated.
4. Switch to Mei Ling and start a **Sentence** session: the guide reads a short sentence, then she spells it one word at a time.

## 3. The blocks

There are eight blocks: **E, T, A, O, I, N, S, H**, the eight most common letters in English, so they spell many short words (HAT, TEN, SHE, NOSE, STONE) and whole sentences (THE HEN SAT ON A NEST). The ESP32-S3 board (firmware in a separate repo) reads one touch sensor per block.

## 4. Connect the board over Bluetooth

The board advertises over Bluetooth Low Energy as **BrailleBlocks** and sends its touch state as a list, one 0/1 per tile, e.g. `[0, 1, 0, 0, 0, 0, 0, 0, 0]`. The tiles are in the order **A E H I N O S T** (items 1 to 8). A 9th item, if sent, is ignored.

```bash
python tutor.py --bluetooth --serve
```

Turn on Bluetooth on the laptop; no pairing is needed. The tutor prints each step: looking for the board, `[OK] Connected to the ESP32 over Bluetooth.`, then `[OK] Receiving input from the ESP32.` If the board drops, the tutor reconnects by itself. Add `--show-board` to print each list the board sends (only when it changes).

- **Close any other program connected to the board first** (such as a test script). The board only accepts one connection at a time, and stops advertising while it's connected.
- **Flicker is filtered out.** Touch sensors flicker on and off while a finger rests on them; a tile only counts again after it has been let go for 0.4 seconds.
- **If the tile order changes,** pass it with `--board-order`, e.g. `--board-order ETAOINSH`.

**USB fallback:** if Bluetooth fails, plug in the cable. If the board prints the same lists over USB, close the Serial Monitor and run `python tutor.py --serve --port COM5`. Use `python tutor.py --list-ports` to find the port.

## How the pieces talk

```
ESP32-S3 --Bluetooth LE "[0, 1, 0, 0, 0, 0, 0, 0, 0]"--> tutor.py --edge-tts / Fish--> speaker
                                                            |
                                        parent app <--HTTP + live events (SSE)
```

## Next steps

- Buzzer or LED reward on a right answer (the board would need a laptop-to-board channel).
- Learner model and AI-generated words and stories, from the build plan.
