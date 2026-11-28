"""One practice session: picks what to ask, takes touches from the blocks (hardware, keyboard or
the parent app's simulator), checks each letter as it arrives, speaks feedback and records results.

Every touch is checked straight away. A wrong letter stays on the tray (shown red in the app)
until the child touches the right block, which replaces it; the word never moves on with a
mistake in it. There's no undo or clear, just like the hardware.

Scores are kept separately:
  letters  every touch counts; correct when it was the right block
  words    every finished word counts; correct when it was spelled with no mistakes
           (letter drill has no word score)

All input arrives on one queue, so the tray, the checks and the event log always agree.
"""

import asyncio
import random
from collections import Counter
from datetime import datetime, timezone

import bank
import guide
from braille import DOTS
from recommender import choose
from speech import CALM, EXCITED, GENTLE, PLAYFUL

PAUSE = {"slow": 2.0, "normal": 1.2, "fast": 0.7}   # seconds between words
SENTENCE_PAUSE = 0.5      # shorter pause between words inside a sentence
MODES = ("letter_drill", "spelling", "sentence")


def now_iso():
    return datetime.now(timezone.utc).isoformat()


class Session:
    def __init__(self, session_id, child_id, mode, settings, store, speaker, tray_slots, letters,
                 on_result=None):
        self.id = session_id
        self.child_id = child_id
        self.mode = mode if mode in MODES else "letter_drill"
        self.settings = settings
        self.store = store
        self.speaker = speaker
        self.tray_slots = tray_slots
        self.letters = [l for l in letters if l in DOTS]
        self.on_result = on_result or (lambda correct: None)
        self.rng = random.Random()

        self.status = "running"
        self.started_at = now_iso()
        self.slots = [None] * tray_slots
        self.current_word = None
        self.events = []
        self.score = {"correct": 0, "total": 0}          # result events (kept for the app's older views)
        self.scores = {"letters": {"correct": 0, "total": 0}, "words": {"correct": 0, "total": 0}}
        self.listeners = set()          # one asyncio.Queue per live subscriber
        self.inbox = asyncio.Queue()    # tile, set, repeat, quit
        self.speech = asyncio.Queue()   # lines to speak, in order

        self.word = None
        self.progress = 0               # letters of the current word spelled correctly so far
        self.word_mistakes = 0          # wrong touches on the current word
        self.letter_mistakes = 0        # wrong touches on the current letter
        self.sentence = None            # (words, index) in sentence mode
        self.phase = "starting"         # starting | awaiting | between | ended
        self.deadline = None            # loop time when the current pause ends
        self.challenge_count = 0
        self.session_confusions = Counter()
        self.task = None                # set by the manager
        self.ready = asyncio.Event()    # set once the first challenge is out

    # ------------------------------------------------------------ public state

    def snapshot(self):
        return {
            "id": self.id,
            "childId": self.child_id,
            "mode": self.mode,
            "status": self.status,
            "startedAt": self.started_at,
            "currentWord": self.current_word,
            "slots": list(self.slots),
            "score": dict(self.score),
            "scores": {k: dict(v) for k, v in self.scores.items()},
            "events": list(self.events),
        }

    def subscribe(self):
        q = asyncio.Queue()
        self.listeners.add(q)
        return q

    def unsubscribe(self, q):
        self.listeners.discard(q)

    # ------------------------------------------------------------ input (queued onto the loop)

    def tile(self, letter):
        self.inbox.put_nowait(("tile", letter))

    def set_tray(self, slots, submit=False):
        """From the app's tile simulator, which sends the whole tray it wants."""
        self.inbox.put_nowait(("set", list(slots)))

    def repeat(self):
        self.inbox.put_nowait(("repeat",))

    def quit(self):
        self.inbox.put_nowait(("quit",))

    # ------------------------------------------------------------ events out

    def _emit(self, event):
        event["at"] = now_iso()
        self.events.append(event)
        t = event["type"]
        if t == "challenge":
            self.current_word = event["word"]
        elif t == "tiles_changed":
            self.slots = list(event["slots"])
        elif t == "result":
            self.score = {"correct": self.score["correct"] + (1 if event["correct"] else 0),
                          "total": self.score["total"] + 1}
        elif t == "status":
            self.status = event["status"]
        for q in list(self.listeners):
            q.put_nowait(event)

    def _emit_scores(self):
        self._emit({"type": "score", **{k: dict(v) for k, v in self.scores.items()}})

    def _say(self, text, style=PLAYFUL):
        self.speech.put_nowait((text, style))

    def _interrupt(self):
        """A new touch: drop lines still waiting and cut off the one playing,
        so the guide answers the latest touch instead of lagging behind."""
        while not self.speech.empty():
            self.speech.get_nowait()
        self.speaker.stop()

    async def _speak_in_order(self):
        while True:
            item = await self.speech.get()
            if item is None:
                return
            text, style = item
            await self.speaker.say(text, style)

    # ------------------------------------------------------------ run

    async def run(self):
        speaker_task = asyncio.create_task(self._speak_in_order())
        try:
            self._say(guide.GREETING, EXCITED)
            self._next_challenge()
            await self._loop()
        finally:
            self.phase = "ended"
            self.store.save()
            self.speech.put_nowait(None)  # let the goodbye finish playing
            try:
                await asyncio.wait_for(speaker_task, 15)
            except (asyncio.TimeoutError, asyncio.CancelledError):
                speaker_task.cancel()
            self._emit({"type": "status", "status": "ended"})

    async def _loop(self):
        loop = asyncio.get_running_loop()
        while True:
            timeout = None if self.deadline is None else max(0.0, self.deadline - loop.time())
            try:
                if timeout is None:
                    msg = await self.inbox.get()
                else:
                    msg = await asyncio.wait_for(self.inbox.get(), timeout)
            except asyncio.TimeoutError:
                msg = ("deadline",)

            kind = msg[0]
            if kind == "deadline":
                self.deadline = None
                if self.phase == "between":
                    self._clear_tray()
                    self._next_challenge()
            elif kind == "quit":
                self._say(guide.GOODBYE, CALM)
                return
            elif kind == "repeat":
                if self.word is not None:
                    self._repeat_prompt()
            elif self.phase != "awaiting":
                continue  # touches are ignored while the guide moves on
            elif kind == "tile":
                self._touch(msg[1])
            elif kind == "set":
                self._set(msg[1])

    # ------------------------------------------------------------ touches

    def _set(self, slots):
        """The simulator sends a whole tray. Treat the newest letter in it as a touch; anything
        else (undo, clear) has no hardware equivalent, so just show the real tray again."""
        incoming = [(s.upper() if isinstance(s, str) else None) for s in slots][: self.tray_slots]
        incoming += [None] * (self.tray_slots - len(incoming))
        added = [s for i, s in enumerate(incoming) if s is not None and s != self.slots[i]]
        for letter in added:  # in slot order, each one is a touch
            if self.phase == "awaiting":
                self._touch(letter)
        if not added and incoming != self.slots:
            self._emit({"type": "tiles_changed", "slots": list(self.slots)})

    def _touch(self, letter):
        letter = letter.upper()
        if letter not in self.letters or self.word is None or self.progress >= len(self.word):
            return
        self._interrupt()
        i = self.progress
        slots = [None] * self.tray_slots
        slots[:i] = list(self.word[:i])
        slots[i] = letter  # replaces a wrong tile left from the last touch, if there was one
        if slots != self.slots:
            self._emit({"type": "tiles_changed", "slots": slots})

        expected = self.word[i]
        correct = letter == expected
        self._record(expected, letter)
        self.scores["letters"]["total"] += 1
        self.on_result(correct)  # the board beeps once for right, twice for wrong

        if not correct:
            self.word_mistakes += 1
            self.letter_mistakes += 1
            text = guide.wrong_letter_text(self.word, i, letter, self.settings["hintsEnabled"])
            self._emit({"type": "result", "word": self.word, "placed": "".join(s or "_" for s in slots[: i + 1]),
                        "correct": False, "feedbackText": text})
            self._emit_scores()
            self._say(text, GENTLE)
            return

        self.scores["letters"]["correct"] += 1
        self.progress += 1
        fixed = self.letter_mistakes > 0
        self.letter_mistakes = 0
        if self.progress < len(self.word):
            self._emit_scores()
            self._say(guide.letter_yes(letter, fixed), EXCITED)
            return
        self._word_done(fixed)

    def _word_done(self, fixed=False):
        word = self.word
        perfect = self.word_mistakes == 0
        if self.mode != "letter_drill":
            self.scores["words"]["total"] += 1
            if perfect:
                self.scores["words"]["correct"] += 1
        sentence = self.sentence if self.mode == "sentence" else None
        text = guide.correct_text(word, sentence, fixed)
        self._emit({"type": "result", "word": word, "placed": word, "correct": True, "feedbackText": text})
        self._emit_scores()
        self._say(text, EXCITED)
        self.store.save()

        self.phase = "between"
        pause = PAUSE[self.settings["pace"]]
        if sentence is not None and sentence[1] < len(sentence[0]) - 1:
            pause = SENTENCE_PAUSE
        self.deadline = asyncio.get_running_loop().time() + pause

    def _clear_tray(self):
        self._emit({"type": "tiles_changed", "slots": [None] * self.tray_slots})

    def _repeat_prompt(self):
        self._say(guide.challenge_text(self.word, self.mode, self.settings["hintsEnabled"], self.sentence), PLAYFUL)

    # ------------------------------------------------------------ challenges

    def _next_challenge(self):
        if self.mode == "sentence":
            if self.sentence and self.sentence[1] < len(self.sentence[0]) - 1:
                self.sentence = (self.sentence[0], self.sentence[1] + 1)
            else:
                prev = " ".join(self.sentence[0]) if self.sentence else None
                pool = bank.sentence_pool(self.letters, self.settings["wordLengthMax"], self.tray_slots, self.rng)
                pick = choose(pool, self._difficulty(), self._stats(), prev, self.rng)
                self.sentence = (pick.split(), 0)
            word = self.sentence[0][self.sentence[1]]
        else:
            if self.mode == "letter_drill":
                pool = self.letters or ["A"]
            else:
                pool = bank.word_pool(self.letters, self.settings["wordLengthMin"],
                                      self.settings["wordLengthMax"], self.tray_slots)
            word = choose(pool, self._difficulty(), self._stats(), self.word, self.rng)
            self.sentence = None

        text = guide.challenge_text(word, self.mode, self.settings["hintsEnabled"], self.sentence)
        self.challenge_count += 1
        self.word = word
        self.progress = 0
        self.word_mistakes = 0
        self.letter_mistakes = 0
        self.phase = "awaiting"
        self.deadline = None
        event = {"type": "challenge", "word": word, "spokenText": text}
        if self.sentence:
            event["sentence"] = list(self.sentence[0])
            event["wordIndex"] = self.sentence[1]
        self._emit(event)
        self._say(text, PLAYFUL)
        self.ready.set()

    def _difficulty(self):
        return self.settings.get("difficulty", "comfort")

    def _stats(self):
        return self.store.letter_stats(self.child_id)

    # ------------------------------------------------------------ records

    def _record(self, expected, placed):
        stats = self.store.letter_stats(self.child_id)
        s = stats.setdefault(expected, {"attempts": 0, "correct": 0, "lastPracticed": None})
        s["attempts"] += 1
        if placed == expected:
            s["correct"] += 1
        s["lastPracticed"] = datetime.now().date().isoformat()
        if placed != expected:
            confusions = self.store.confusions(self.child_id)
            pair = confusions.setdefault(f"{expected}>{placed}", {"expected": expected, "placed": placed, "count": 0})
            pair["count"] += 1
            self.session_confusions[(expected, placed)] += 1
            self.store.save()

    def summary(self):
        l, w = self.scores["letters"], self.scores["words"]
        lines = [f"Letters right: {l['correct']} of {l['total']}"]
        if self.mode != "letter_drill":
            lines.append(f"Words spelled with no mistakes: {w['correct']} of {w['total']}")
        if self.session_confusions:
            lines.append("Mix-ups (asked -> touched):")
            for (asked, pressed), n in self.session_confusions.most_common():
                lines.append(f"  {asked} -> {pressed}: {n}x")
        return "\n".join(lines)
