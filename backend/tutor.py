"""Braille Blocks tutor. Asks the child to find letters, words or sentences, listens for which
braille blocks they touch (from the ESP32-S3 over Bluetooth, a USB cable, or the keyboard when no
board is connected), and speaks friendly feedback.

Parent app + keyboard:   python tutor.py --serve
Parent app + board:      python tutor.py --serve --bluetooth
USB cable fallback:      python tutor.py --serve --port COM5
Without the parent app:  python tutor.py --mode spelling  (or letter_drill / sentence)
List serial ports:       python tutor.py --list-ports
"""

import argparse
import asyncio
import json
import sys
import threading
import time

import recommender
from braille import DOTS
from guide import GOODBYE, GREETING, preload_phrases
from server import Manager, start_http
from session import MODES
from speech import CALM, ENGINES, EXCITED, KOKORO_URL, Speaker
from store import Store

TRAY_SLOTS = 5


# ---------------------------------------------------------------- input sources
# Each source turns what it hears into tuples for Manager.handle_input, e.g. ("tile", "D").
# They run on their own threads and hand messages to the event loop with call_soon_threadsafe.

class KeyboardInput:
    """Stands in for the blocks: type a letter + Enter to touch that block. Nothing else, like the hardware."""

    def __init__(self, dispatch):
        self.dispatch = dispatch

    def start(self):
        print("Keyboard mode: type a letter + Enter to touch that block. Ctrl+C stops.\n")
        threading.Thread(target=self._run, daemon=True).start()

    def _run(self):
        for line in sys.stdin:
            word = line.strip().upper()
            if len(word) == 1 and word in DOTS:
                self.dispatch(("tile", word))
        self.dispatch(("quit",))

    def send(self, msg):
        pass  # nothing to light up or buzz in keyboard mode


class BoardMessages:
    """Turns the board's touch-state lists into tutor messages.

    The board sends a list like "[0, 1, 0, 0, 0, 0, 0, 0, 0]": one 0/1 per tile, in the board's
    order (A E H I N O S T by default; extra items are ignored). 1 means that tile is touched.
    It can send as often as it likes: a touch fires once, when an item goes from 0 to 1.
    """

    # Touch sensors flicker (1, 0, 1, 0 ...) while a finger rests on them. A tile only counts
    # again after it has been let go for this long.
    RELEASE_SECONDS = 0.4
    show = False  # --show-board: print each list the board sends (when it changes)

    def __init__(self, dispatch, order):
        self.dispatch = dispatch
        self.letters = list(order)
        self.state = None  # last touch-state list
        self.receiving = False
        self.released_at = {}  # letter -> when it last went from 1 to 0
        self.down = set()      # letters counted as held right now
        self.last_shown = None

    def reset(self):
        self.state = None
        self.last_shown = None
        self.receiving = False
        self.down.clear()
        self.released_at.clear()

    def handle_state(self, state):
        if len(state) < len(self.letters):
            print(f"  (board sent {len(state)} items but there are {len(self.letters)} tiles: "
                  f"{' '.join(self.letters)}. Ignoring it.)")
            return
        state = state[: len(self.letters)]  # extra items (e.g. a 9th pin) are ignored
        if not self.receiving:
            print("[OK] Receiving input from the ESP32.")
            self.receiving = True
        self.state = state
        now = time.monotonic()
        for letter, on in zip(self.letters, state):
            if on:
                if letter in self.down:
                    # Back on. A new touch only if it was off for long enough; otherwise flicker.
                    released = self.released_at.pop(letter, None)
                    if released is None or now - released < self.RELEASE_SECONDS:
                        continue
                self.down.add(letter)
                self.dispatch(("tile", letter))
            elif letter in self.down:
                self.released_at.setdefault(letter, now)  # when it was let go

    def handle(self, line):
        line = line.strip()
        if self.show and line and line != self.last_shown:
            self.last_shown = line
            print(f"  (board sent {line})")
        if not (line.startswith("[") and line.endswith("]")):
            return  # boot messages and other chatter from the board
        try:
            state = [1 if int(v) else 0 for v in json.loads(line)]
        except (ValueError, TypeError):
            print(f"  (board sent something unreadable: {line})")
            return
        self.handle_state(state)


class BluetoothInput:
    """Connects to the ESP32-S3 over Bluetooth Low Energy (Nordic UART service) and reads its
    touch-state lists. Reconnects by itself if the connection drops.

    Runs in its own thread with its own event loop: on Windows, the audio player sets up the main
    thread in a way that stops Bluetooth callbacks from arriving ("Thread is configured for
    Windows GUI but callbacks are not working")."""

    NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e"   # ESP32 -> laptop notifications

    def __init__(self, dispatch, order, name="BrailleBlocks"):
        self.messages = BoardMessages(dispatch, order)
        self.name = name
        self.order = order

    def start(self):
        threading.Thread(target=lambda: asyncio.run(self._run()), daemon=True).start()

    async def _run(self):
        try:
            from bleak import BleakClient, BleakScanner
        except ImportError:
            print("[!!] Bluetooth needs the bleak library: pip install bleak")
            return
        while True:
            print(f'[..] Looking for the ESP32 ("{self.name}") over Bluetooth...')
            try:
                dev = await BleakScanner.find_device_by_name(self.name, timeout=10)
            except Exception as e:  # Bluetooth off, no adapter, ...
                print(f"[!!] Bluetooth scan failed: {e}. Is Bluetooth turned on on this laptop?")
                await asyncio.sleep(3)
                continue
            if dev is None:
                print("     Not found yet. Is the ESP32 powered? Close any other program connected to it.")
                continue

            def on_data(_, data):
                self.messages.handle(data.decode(errors="ignore"))

            try:
                async with BleakClient(dev) as client:
                    print(f"[OK] Connected to the ESP32 over Bluetooth.")
                    await client.start_notify(self.NUS_TX, on_data)
                    while client.is_connected:
                        await asyncio.sleep(0.5)
            except Exception as e:
                print(f"[!!] Bluetooth error: {e}")
            print("[!!] ESP32 disconnected. Reconnecting...")
            self.messages.reset()  # a fresh start after reconnecting
            await asyncio.sleep(1)

    def send(self, msg):
        pass  # the Bluetooth sketch has no buzzer channel yet


class SerialInput:
    """USB cable fallback: reads the same touch-state lists from the ESP32-S3 over serial."""

    def __init__(self, dispatch, order, port, baud=115200):
        import serial  # pyserial
        self.dispatch = dispatch
        self.messages = BoardMessages(dispatch, order)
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
                self.dispatch(("quit",))
                return
            self.messages.handle(raw.decode(errors="ignore"))

    def send(self, msg):
        try:
            self.ser.write((msg + "\n").encode())
        except Exception:
            pass


# ---------------------------------------------------------------- main

async def main(args):
    loop = asyncio.get_running_loop()
    letters = [c for c in args.letters.upper() if c in DOTS]
    speaker = Speaker(voice=args.voice, rate=args.rate, mute=args.mute,
                      engine=args.tts, kokoro_url=args.kokoro_url)
    store = Store()

    def dispatch(msg):
        loop.call_soon_threadsafe(manager.handle_input, msg)

    order = [c for c in args.board_order.upper() if c in DOTS]
    BoardMessages.show = args.show_board
    if args.bluetooth:
        link = BluetoothInput(dispatch, order, args.ble_name)
    elif args.port:
        link = SerialInput(dispatch, order, args.port, args.baud)
    else:
        link = KeyboardInput(dispatch)

    manager = Manager(
        speaker, store, letters, TRAY_SLOTS,
        on_result=lambda correct: link.send("OK" if correct else "NO"),
    )

    print(f"Preparing voice ({args.tts}, {speaker.voice_name})...")
    problem = await speaker.check()
    if problem:
        print(f"[!!] {problem}")
    # Download every line the guide can say in the background, so replies play instantly
    # (and still work if the internet drops). Only the first run takes a while; it's cached after.
    await speaker.prepare([(GREETING, EXCITED), (GOODBYE, CALM)])
    asyncio.create_task(speaker.prepare(preload_phrases(letters, TRAY_SLOTS), background=True))
    runner = await start_http(manager, args.http_port) if args.serve else None
    if runner:
        print(f"Parent app API on http://127.0.0.1:{args.http_port}/api\n")
    link.start()

    if args.serve:
        # The parent app picks the child and mode. The keyboard (or the board) plays the tray.
        if isinstance(link, KeyboardInput):
            print("Waiting for a session from the parent app. Then type a letter + Enter here to touch a block.")
        else:
            print("Waiting for a session from the parent app. Then touch the blocks.")
        print("Press Ctrl+C to stop.\n")
        await asyncio.Event().wait()
        return

    rec = recommender.recommend(store.letter_stats(args.child), store.confusions(args.child))
    print(f"Suggested for {args.child}: {rec['mode']} in {rec['difficulty']} mode. {rec['reason']}\n")

    session = manager.start(args.child, args.mode, args.difficulty)
    try:
        await session.task
    finally:
        print("\n" + session.summary())


def list_ports():
    from serial.tools import list_ports as lp
    ports = list(lp.comports())
    if not ports:
        print("No serial ports found. Is the ESP32-S3 plugged in with a data USB cable?")
    for p in ports:
        print(f"{p.device}  -  {p.description}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Braille Blocks tutor")
    ap.add_argument("--bluetooth", "--ble", action="store_true",
                    help="connect to the ESP32-S3 over Bluetooth (the board advertises as BrailleBlocks)")
    ap.add_argument("--ble-name", default="BrailleBlocks", help="the board's Bluetooth name")
    ap.add_argument("--board-order", default="AEHINOST",
                    help="letter of each item in the board's touch list, in order (default AEHINOST)")
    ap.add_argument("--port", help="USB fallback: ESP32-S3 serial port, e.g. COM5 or /dev/cu.usbmodem1101")
    ap.add_argument("--baud", type=int, default=115200)
    ap.add_argument("--letters", default="AEHINOST",
                    help="letters on your blocks (default AEHINOST, i.e. E T A O I N S H)")
    ap.add_argument("--mode", choices=MODES, default="letter_drill",
                    help="letter_drill (single letters), spelling (words) or sentence")
    ap.add_argument("--difficulty", choices=recommender.DIFFICULTIES, default=None,
                    help="comfort (practise the letters that are hard) or difficult (more dots, harder)")
    ap.add_argument("--child", default="aisha", help="child id, as shown in the parent app")
    ap.add_argument("--serve", action="store_true", help="also run the HTTP API for the parent app")
    ap.add_argument("--http-port", type=int, default=8000)
    ap.add_argument("--tts", choices=ENGINES, default="edge",
                    help="voice engine: edge (default), fish (free expressive Fish Audio voice via "
                         "OpenRouter, needs OPENROUTER_API_KEY) or kokoro (local Kokoro-FastAPI)")
    ap.add_argument("--kokoro-url", default=KOKORO_URL, help="Kokoro-FastAPI base URL")
    ap.add_argument("--voice", default=None,
                    help="voice: edge default en-US-JennyNeural; fish default hannah (or paula, laura, gigi, "
                         "or a fish.audio voice id); kokoro default af_heart")
    ap.add_argument("--rate", default="+0%", help="extra speed on top of the playful style, e.g. -10%% is slower")
    ap.add_argument("--mute", action="store_true", help="print instead of speaking (for testing)")
    ap.add_argument("--show-board", action="store_true",
                    help="print each touch list the board sends (only when it changes)")
    ap.add_argument("--list-ports", action="store_true")
    args = ap.parse_args()
    if args.list_ports:
        list_ports()
    else:
        try:
            asyncio.run(main(args))
        except KeyboardInterrupt:
            pass
