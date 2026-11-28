# Braille Blocks: tutor starter

The tutor is a playful explorer: it stretches out letter names ("Deeeeee!"), sounds bouncy and cheerful, and celebrates each find. It waits for the child to touch a braille block, then says whether they were right. When the child is wrong, it explains the difference in dots:

> "Nice try! You touched E, which has dots 1 and 5. We need D. D also has dot 4. Try again!"

Letters the child gets wrong come up more often. When the session ends, the tutor prints which letters the child mixed up.

## Files

| File | What it does |
| --- | --- |
| `tutor.py` | Main program: game loop; keyboard, WiFi or USB input |
| `braille.py` | Braille dot table and the "how do these letters differ" explanation |
| `speech.py` | edge-tts voice, cached in `.tts_cache/` so repeated phrases play instantly |
| `firmware/braille_touch/braille_touch.ino` | ESP32-S3 sketch: reads 5 touch modules and sends `KEY D` to the laptop over WiFi (USB as fallback) |

## 1. Run it now, without the board

```bash
cd braille-blocks
python -m venv .venv
# Windows: .venv\Scripts\activate     Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
python tutor.py
```

Type a letter and press Enter to "touch" that block. Type `r` to repeat the question and `q` to quit. The first run needs internet, because edge-tts uses Microsoft's online voices. After that, any phrase already heard is cached.

Options:

- `--voice en-US-AnaNeural` gives a higher, child's voice (squeakier). `--voice en-SG-LunaNeural` gives Singapore English. The default is `en-US-JennyNeural`, a clear, friendly adult voice.
- `--rate -20%` speaks slower than the playful default.
- `--letters ABCDE` sets which letters are on your blocks. The default is ABCDE.
- `--mute` prints the speech instead of playing it.

## 2. Wire the blocks

The MVP has five blocks: **A, B, C, D, E**. Each block has its own touch sensor module. The module's OUT pin goes HIGH while it is touched.

| Module pin | Connect to |
| --- | --- |
| VCC | 3.3V |
| GND | GND |
| OUT | the block's GPIO below |

| Block | A | B | C | D | E | Repeat (optional) | Buzzer (optional) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GPIO | 4 | 5 | 6 | 7 | 15 | 16 | 17 |

These pins avoid the ESP32-S3's boot, USB and flash/PSRAM pins. Change them at the top of the sketch if needed.

**Why A to E:**
- Braille is traditionally taught starting with A to J, which only use the top four dots.
- Each of these letters differs from another by a single dot, so "feel the difference" feedback works well. A (1) vs B (1-2), C (1-4) vs D (1-4-5), E (1-5) vs D.
- They spell real words for the next mode: BAD, BED, CAB, DAB, BEAD, ACE.

## 3. Connect over WiFi

1. **Use a phone hotspot.** Campus WiFi usually blocks devices from talking to each other. Connect the laptop and the board to the same hotspot.
2. In `firmware/braille_touch/braille_touch.ino`, set `WIFI_SSID` and `WIFI_PASSWORD` to the hotspot.
3. In the Arduino IDE, select **ESP32S3 Dev Module**. Set PSRAM to **OPI PSRAM**, Flash Size to **16MB** and **USB CDC On Boot** to Enabled. If upload fails, try Upload Mode **UART / Hardware CDC**, as the hackathon slides suggest.
4. Upload, then open the Serial Monitor at 115200 baud. You should see `Connected, board IP: ...`, and touching a block prints `KEY A 0` and so on.
5. On the laptop, run:

```bash
python tutor.py --wifi
```

When it prints `(board connected from ...)`, you're live.

**If the board is never found:**
- **Windows:** when the firewall asks about Python, allow it on private networks.
- **Broadcast blocked:** some hotspots block broadcast messages. Copy the laptop IP that the tutor prints into `LAPTOP_IP` in the sketch, then upload again.

**USB fallback (keep this ready for the booth):** the board also prints every message over USB. If WiFi fails, plug in the cable, close the Serial Monitor and run `python tutor.py --port COM5`. Use `python tutor.py --list-ports` to find the port.

## How the pieces talk

```
ESP32-S3 --WiFi UDP "KEY D 12" (sent twice)--> tutor.py (port 4210) --edge-tts--> speaker
         <--------- "OK" / "NO" (port 4211) ---  buzzer beeps once for right, twice for wrong
```

The board also sends `HELLO` every 2 seconds, so the tutor knows where to reply. Each message carries a number, so the tutor can ignore the duplicate copy.

## Next steps

- Servo flag or LED reward on `OK`.
- Words mode: spell BAD or BED by touching blocks in order.
- Learner model and AI-generated words and stories, from the build plan.
