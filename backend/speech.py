"""Text-to-speech with edge-tts, cached to disk so repeated phrases play instantly
and the demo keeps working for phrases already heard if the WiFi drops.

Each phrase can carry a Style (speed + pitch) so the tutor sounds like a bouncy,
playful explorer instead of a flat narrator. edge-tts only exposes rate and pitch
per call, so the "drag" and excitement come from styles plus stretched spelling in the text.
"""

import asyncio
import hashlib
import pathlib
from typing import NamedTuple

import edge_tts

# Bright, playful voices. Change with --voice.
#   en-US-JennyNeural   friendly, clear adult voice (default; less squeaky)
#   en-US-AnaNeural     a child's voice, higher and squeakier
#   en-SG-LunaNeural    Singapore English
DEFAULT_VOICE = "en-US-JennyNeural"


class Style(NamedTuple):
    """How a phrase is delivered. rate is a percent change, pitch is a shift in Hz."""
    rate: str = "+0%"
    pitch: str = "+0Hz"


PLAYFUL = Style("+25%", "+12Hz")   # questions and invitations: bouncy
EXCITED = Style("+30%", "+20Hz")   # praise and cheers: bright and fast
GENTLE = Style("+15%", "+0Hz")     # "oops" and hints: warm, still quick
CALM = Style("+15%", "-5Hz")       # goodbye


def _percent(text):
    return int(text.strip().rstrip("%"))


def _hz(text):
    return int(text.strip().rstrip("Hz"))


class Speaker:
    def __init__(self, voice=DEFAULT_VOICE, rate="+0%", pitch="+0Hz",
                 cache_dir=pathlib.Path(__file__).parent / ".tts_cache", mute=False):
        # rate and pitch here are extra adjustments added on top of each phrase's style.
        self.voice, self.rate, self.pitch = voice, rate, pitch
        self.cache_dir = pathlib.Path(cache_dir)
        self.cache_dir.mkdir(exist_ok=True)
        self.mute = mute
        self._locks = {}
        self._cut = 0  # goes up on every stop(), so a line that was still loading isn't played
        if not mute:
            import pygame  # imported here so --mute works without it
            pygame.mixer.init()
            self._pygame = pygame

    def _settings(self, style):
        style = style or Style()
        rate = f"{_percent(style.rate) + _percent(self.rate):+d}%"
        pitch = f"{_hz(style.pitch) + _hz(self.pitch):+d}Hz"
        return rate, pitch

    def _path_for(self, text, rate, pitch):
        key = f"{self.voice}|{rate}|{pitch}|{text}"
        return self.cache_dir / (hashlib.sha1(key.encode()).hexdigest()[:16] + ".mp3")

    async def _ensure(self, text, style=None):
        rate, pitch = self._settings(style)
        path = self._path_for(text, rate, pitch)
        # One download per phrase, even if pre-loading and speaking ask for it at the same time.
        lock = self._locks.setdefault(path, asyncio.Lock())
        async with lock:
            if not path.exists():
                tmp = path.with_suffix(".part")
                await edge_tts.Communicate(text, self.voice, rate=rate, pitch=pitch).save(str(tmp))
                tmp.replace(path)
        return path

    async def prepare(self, phrases):
        """Download phrases ahead of time so the first time they're said has no delay.
        phrases: list of (text, Style) pairs."""
        if self.mute:
            return
        sem = asyncio.Semaphore(8)
        failed = []

        async def one(text, style):
            async with sem:
                try:
                    await self._ensure(text, style)
                except Exception:  # network hiccup: say() will retry later
                    failed.append(text)

        await asyncio.gather(*(one(t, s) for t, s in phrases))
        if failed:
            print(f"[!!] {len(failed)} voice lines couldn't be downloaded (no internet?). They'll be tried again when needed.")

    def stop(self):
        """Cut off whatever is playing now (a new touch came in)."""
        self._cut += 1
        if not self.mute:
            try:
                self._pygame.mixer.music.stop()
            except Exception:
                pass

    async def say(self, text, style=None):
        if self.mute:
            print(f"  [voice] {text}")
            return
        cut = self._cut
        try:
            path = await self._ensure(text, style)
        except Exception as e:
            print(f"  (speech unavailable: {e})")
            return
        if cut != self._cut:
            return  # stopped while this line was loading
        mixer = self._pygame.mixer
        try:
            mixer.music.load(str(path))
            mixer.music.play()
        except Exception as e:
            print(f"  (could not play audio: {e})")
            return
        # Give the mixer a moment to start; if it never does, the child hears nothing.
        started = False
        for _ in range(20):
            await asyncio.sleep(0.05)
            if mixer.music.get_busy():
                started = True
                break
        if not started:
            if cut == self._cut:
                print(f"  (audio did not start for {path.name}; check the speaker and volume)")
            mixer.music.unload()
            return
        while mixer.music.get_busy():
            await asyncio.sleep(0.05)
        mixer.music.unload()  # release the file (needed on Windows)
