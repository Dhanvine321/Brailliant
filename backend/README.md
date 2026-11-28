# Braille Blocks: tutor

The tutor is a playful explorer: it stretches out letter names ("Deeeeee!"), sounds bouncy and cheerful, and keeps every line short. It asks for a letter, word or sentence, listens for which braille block the child touches, and answers each touch straight away. When the child is wrong, it says which dots the right letter has:

> "So close! That's A. O is dots 1, 3 and 5."

A word never moves on with a mistake in it: the guide waits for the right block. Letters the child gets wrong come up more often (comfort mode). When the session ends, the tutor prints the scores and which letters the child mixed up.

## Files

| File | What it does |
| --- | --- |
| `tutor.py` | Entry point: Bluetooth, USB or keyboard input, and the optional parent app API (`--serve`) |
| `session.py` | One practice session: picks what to ask, checks each touch, speaks, keeps scores, records results |
| `recommender.py` | Comfort and difficult choices, and the mode suggestion for each child |
| `bank.py` | Word and sentence lists, filtered to the letters on the blocks |
| `guide.py` | What the guide says (challenges, feedback, the "Deeeee" letter stretching) |
| `server.py` | HTTP API for the parent app (`frontend/`), with live session events over SSE |
| `store.py` | Saves letter accuracy and mix-ups per child to `data/store.json` (kept on this laptop) |
| `braille.py` | Braille dot table and the "how do these letters differ" explanation |
| `speech.py` | edge-tts voice, cached in `.tts_cache/` so repeated phrases play instantly |
| `../frontend/` | The parent app (React), in the folder next to this one. See `../frontend/README.md` |

## 1. Run it now, without the board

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
- `--letters AEHINOST` sets which letters are on your blocks. The default is AEHINOST (E T A O I N S H).
- `--mute` prints the speech instead of playing it.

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

With `--serve` the tutor waits for the parent app to start a session (pick the child, mode and difficulty there). In another terminal, from `../frontend/`: `npm install` then `npm run dev`. The app needs **Node 20.19 or newer** (22 LTS is fine). Keep `VITE_USE_MOCKS=false` in `../frontend/.env` to use the real backend. Starting a session in the app plays on the laptop speakers, and the board (or keyboard) plays the running session.

Children, daily progress, custom word lists and the demo reset are still served by the mock. Custom word lists don't reach sessions yet; sessions use the built-in word bank.

## 2. The blocks

There are eight blocks: **E, T, A, O, I, N, S, H**, the eight most common letters in English, so they spell many short words (HAT, TEN, SHE, NOSE, STONE) and whole sentences (THE HEN SAT ON A NEST). The ESP32-S3 sketch reads one touch pin per block.

## 3. Connect the board over Bluetooth

The board advertises over Bluetooth Low Energy as **BrailleBlocks** and sends its touch state as a list, one 0/1 per tile, e.g. `[0, 1, 0, 0, 0, 0, 0, 0, 0]`. The tiles are in the order **E T A O I N S H**. A 9th item, if sent, is ignored.

```bash
python tutor.py --bluetooth --serve
```

Turn on Bluetooth on the laptop; no pairing is needed. The tutor prints each step: looking for the board, `[OK] Step 2: connected`, then `(board: touched E)` for every touch. If the board drops, the tutor reconnects by itself.

- **Close any other program connected to the board first** (such as a test script). The board only accepts one connection at a time, and stops advertising while it's connected.
- **Flicker is filtered out.** Touch sensors flicker on and off while a finger rests on them; a tile only counts again after it has been let go for 0.4 seconds.
- **If the tile order changes,** pass it with `--board-order`, e.g. `--board-order AEHINOST`.

**USB fallback:** if Bluetooth fails, plug in the cable. If the sketch prints the same lists over USB, close the Serial Monitor and run `python tutor.py --serve --port COM5`. Use `python tutor.py --list-ports` to find the port.

## How the pieces talk

```
ESP32-S3 --Bluetooth LE "[0, 1, 0, 0, 0, 0, 0, 0, 0]"--> tutor.py --edge-tts--> speaker
                                                            |
                                        parent app <--HTTP + live events (SSE)
```

## Next steps

- Buzzer or LED reward on a right answer (the Bluetooth sketch would need a laptop-to-board channel).
- Learner model and AI-generated words and stories, from the build plan.
