"""Braille Blocks tutor: asks the child to find a letter, listens for which braille
block they touch (from the ESP32-S3 over USB serial, or the keyboard when no board
is connected), and speaks friendly feedback.

Run without the board:   python tutor.py
Run with the board:      python tutor.py --wifi             (board on the same hotspot)
USB cable fallback:      python tutor.py --port COM5        (Windows)
                         python tutor.py --port /dev/cu.usbmodem1101   (Mac)
List serial ports:       python tutor.py --list-ports
"""

import argparse
import asyncio
import random
import socket
import sys
import threading
import time
from collections import Counter

from braille import DOTS, difference_hint, dots_phrase
from speech import CALM, DEFAULT_VOICE, EXCITED, GENTLE, PLAYFUL, Speaker

PRAISE = ["Yay, you found it!", "Woohoooo!, great job!", "Yes, that's it!", "Amazing explorer!",
          "You did it, you're a braille star!"]
ENCOURAGE = ["Oopsie! Good try!", "Ooh, so close!", "Uh oh, nice try!"]
GREETING = "Hey there braille explorer! Let's go on a dot adventure together! Touch the block I ask for!"
GOODBYE = "Byeee explorer! What an adventure! See you next time!"

# How each letter is stretched out when the tutor says it, like a playful explorer would.
LETTER_NAMES = {
    "A": "ay", "B": "bee", "C": "see", "D": "dee", "E": "ee", "F": "eff", "G": "jee",
    "H": "aych", "I": "eye", "J": "jay", "K": "kay", "L": "el", "M": "em", "N": "en",
    "O": "oh", "P": "pee", "Q": "cue", "R": "are", "S": "ess", "T": "tee", "U": "you",
    "V": "vee", "W": "double you", "X": "ex", "Y": "why", "Z": "zee",
}


# Letters that sound wrong when stretched (E becomes "eeeeee"), so they are said plainly.
NOT_STRETCHED = {"E", "A"}


def drag(letter):
    """'D' -> 'Deeeeee'. The last sound of the letter name is held out."""
    if letter in NOT_STRETCHED:
        return letter
    name = LETTER_NAMES[letter]
    return (name[:-1] + name[-1] * 5).capitalize()


# ---------------------------------------------------------------- input sources
class KeyboardInput:
    """Type a letter and press Enter to 'touch' that block. 'r' repeats, 'q' quits."""

    def __init__(self, loop, queue):
        self.loop, self.queue = loop, queue

    def start(self):
        print("Keyboard mode: type a letter + Enter to touch a block, 'r' to repeat, 'q' to quit.\n")
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        for line in sys.stdin:
            word = line.strip().upper()
            if word == "Q":
                event = "QUIT"
            elif word == "R":
                event = "REPEAT"
            elif len(word) == 1 and word in DOTS:
                event = word
            else:
                continue
            self.loop.call_soon_threadsafe(self.queue.put_nowait, event)
        self.loop.call_soon_threadsafe(self.queue.put_nowait, "QUIT")

    def send(self, msg):
        pass  # nothing to light up or buzz in keyboard mode


class BoardMessages:
    """Turns board lines ('KEY D 17', 'REPEAT 18', 'HELLO') into tutor events.
    The board sends each message twice over WiFi; the number at the end lets us drop the copy."""

    def __init__(self, loop, queue):
        self.loop, self.queue = loop, queue
        self.recent = {}  # message -> time first seen

    def handle(self, line):
        line = line.strip().upper()
        if not line or line == "HELLO":
            return
        now = time.time()
        if now - self.recent.get(line, 0) < 2:
            return  # duplicate copy
        self.recent = {k: t for k, t in self.recent.items() if now - t < 2}
        self.recent[line] = now
        parts = line.split()
        if parts[0] == "KEY" and len(parts) >= 2 and parts[1] in DOTS:
            self.loop.call_soon_threadsafe(self.queue.put_nowait, parts[1])
        elif parts[0] == "REPEAT":
            self.loop.call_soon_threadsafe(self.queue.put_nowait, "REPEAT")
        else:
            print(f"  (board says: {line})")


class WifiInput:
    """Listens for the ESP32-S3 over WiFi (UDP) and sends 'OK' / 'NO' back to it."""

    def __init__(self, loop, queue, port=4210, board_port=4211):
        self.messages = BoardMessages(loop, queue)
        self.board_port = board_port
        self.board_ip = None
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.sock.bind(("0.0.0.0", port))
        self.port = port

    def start(self):
        print(f"Waiting for the ESP32-S3 on WiFi (UDP port {self.port}).")
        print(f"This laptop's IP: {local_ip()}  (put this in LAPTOP_IP if the board is never found)\n")
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        while True:
            data, (ip, _) = self.sock.recvfrom(256)
            if ip != self.board_ip:
                self.board_ip = ip
                print(f"  (board connected from {ip})")
            self.messages.handle(data.decode(errors="ignore"))

    def send(self, msg):
        if self.board_ip:
            try:
                self.sock.sendto(msg.encode(), (self.board_ip, self.board_port))
            except OSError:
                pass


def local_ip():
    """Best guess at this laptop's IP on the current network."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))  # no data is sent; this just picks the right interface
        return s.getsockname()[0]
    except OSError:
        return "unknown"
    finally:
        s.close()


class SerialInput:
    """USB cable fallback: reads the same lines from the ESP32-S3 over serial."""

    def __init__(self, loop, queue, port, baud=115200):
        import serial  # pyserial
        self.loop, self.queue = loop, queue
        self.messages = BoardMessages(loop, queue)
        self.ser = serial.Serial(port, baud, timeout=0.1)
        time.sleep(2)  # opening the port can reset the board; let it boot
        self.ser.reset_input_buffer()

    def start(self):
        print(f"Listening to the ESP32-S3 on {self.ser.port}.\n")
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        while True:
            try:
                raw = self.ser.readline()
            except Exception as e:
                print(f"  (serial error: {e})")
                self.loop.call_soon_threadsafe(self.queue.put_nowait, "QUIT")
                return
            self.messages.handle(raw.decode(errors="ignore"))

    def send(self, msg):
        try:
            self.ser.write((msg + "\n").encode())
        except Exception:
            pass


# ---------------------------------------------------------------- tutor logic
class Tutor:
    def __init__(self, letters, speaker, link, queue):
        self.letters = letters
        self.speaker, self.link, self.queue = speaker, link, queue
        self.mistakes = Counter()      # letter asked -> times got wrong
        self.confusions = Counter()    # (asked, pressed) -> count
        self.correct = 0
        self.previous = None

    def pick_target(self):
        # Letters the child gets wrong come up more often (first step toward the learner model).
        choices = [l for l in self.letters if l != self.previous] or self.letters
        weights = [1 + 2 * self.mistakes[l] for l in choices]
        target = random.choices(choices, weights)[0]
        self.previous = target
        return target

    def prompt(self, target):
        return f"Let's find the letter... {drag(target)}! Can you touch it? It has {dots_phrase(target)}!"

    def drain(self):
        """Ignore touches that happened while the tutor was talking."""
        while not self.queue.empty():
            event = self.queue.get_nowait()
            if event == "QUIT":
                self.queue.put_nowait("QUIT")
                return

    def phrases_to_preload(self):
        """(text, style) pairs for every line the tutor can say, so nothing waits on the network."""
        phrases = [(GREETING, EXCITED), (GOODBYE, CALM)]
        for t in self.letters:
            phrases.append((self.prompt(t), PLAYFUL))
            phrases += [(f"{p} That's {t}!", EXCITED) for p in PRAISE]
        return phrases

    async def say(self, text, style=PLAYFUL):
        await self.speaker.say(text, style)
        self.drain()

    async def run(self):
        await self.say(GREETING, EXCITED)
        while True:
            target = self.pick_target()
            await self.say(self.prompt(target), PLAYFUL)
            while True:
                event = await self.queue.get()
                if event == "QUIT":
                    await self.say(GOODBYE, CALM)
                    return
                if event == "REPEAT":
                    await self.say(self.prompt(target), PLAYFUL)
                    continue
                if event == target:
                    self.correct += 1
                    self.link.send("OK")
                    await self.say(f"{random.choice(PRAISE)} That's {target}!", EXCITED)
                    break
                # wrong block
                self.mistakes[target] += 1
                self.confusions[(target, event)] += 1
                self.link.send("NO")
                await self.say(
                    f"{random.choice(ENCOURAGE)} You touched {event}, which has {dots_phrase(event)}. "
                    f"We need {target}. {difference_hint(event, target)} Let's try again, explorer!",
                    GENTLE)

    def summary(self):
        lines = [f"Correct answers: {self.correct}"]
        if self.confusions:
            lines.append("Mix-ups (asked -> touched):")
            for (asked, pressed), n in self.confusions.most_common():
                lines.append(f"  {asked} -> {pressed}: {n}x")
        return "\n".join(lines)


# ---------------------------------------------------------------- main
async def main(args):
    loop = asyncio.get_running_loop()
    queue = asyncio.Queue()
    speaker = Speaker(voice=args.voice, rate=args.rate, mute=args.mute)
    if args.wifi:
        link = WifiInput(loop, queue, args.udp_port)
    elif args.port:
        link = SerialInput(loop, queue, args.port, args.baud)
    else:
        link = KeyboardInput(loop, queue)

    letters = [c for c in args.letters.upper() if c in DOTS]
    tutor = Tutor(letters, speaker, link, queue)

    print("Preparing voice...")
    await speaker.prepare(tutor.phrases_to_preload())
    link.start()
    try:
        await tutor.run()
    finally:
        print("\n" + tutor.summary())


def list_ports():
    from serial.tools import list_ports as lp
    ports = list(lp.comports())
    if not ports:
        print("No serial ports found. Is the ESP32-S3 plugged in with a data USB cable?")
    for p in ports:
        print(f"{p.device}  -  {p.description}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Braille Blocks tutor")
    ap.add_argument("--wifi", action="store_true", help="listen for the ESP32-S3 over WiFi")
    ap.add_argument("--udp-port", type=int, default=4210)
    ap.add_argument("--port", help="USB fallback: ESP32-S3 serial port, e.g. COM5 or /dev/cu.usbmodem1101")
    ap.add_argument("--baud", type=int, default=115200)
    ap.add_argument("--letters", default="ABCDE", help="letters on your blocks (default ABCDE)")
    ap.add_argument("--voice", default=DEFAULT_VOICE)
    ap.add_argument("--rate", default="+0%", help="extra speed on top of the playful style, e.g. -10%% is slower")
    ap.add_argument("--mute", action="store_true", help="print instead of speaking (for testing)")
    ap.add_argument("--list-ports", action="store_true")
    args = ap.parse_args()
    if args.list_ports:
        list_ports()
    else:
        try:
            asyncio.run(main(args))
        except KeyboardInterrupt:
            pass
