"""Text-to-speech, cached to disk so repeated phrases play instantly
and the demo keeps working for phrases already heard if the WiFi drops.

Three engines (pick with --tts):
  edge    Microsoft's online voices through edge-tts. Free, no key, fast. The default.
  fish    Fish Audio S2.1 Pro through OpenRouter's free tier. The most expressive and
          human-sounding free voice: each line gets an emotion direction such as [excited].
          Needs OPENROUTER_API_KEY. The free tier only allows about 50 lines a day, so lines
          are made the first time they're needed (then cached forever), and while Fish is
          unavailable or rate-limited the line is said with the edge voice instead.
  kokoro  Kokoro-82M running locally on the CPU through Kokoro-FastAPI (Docker). Free and
          offline, but makes one line at a time.

Each phrase carries a Style. edge-tts turns it into speed and pitch; Fish turns it into an
emotion direction; Kokoro uses half of its speed-up (it has no pitch control).
"""

import asyncio
import hashlib
import os
import pathlib
import time
from typing import NamedTuple

# Edge voices. Change with --voice.
#   en-US-JennyNeural   friendly, clear adult voice (default; less squeaky)
#   en-US-AnaNeural     a child's voice, higher and squeakier
#   en-SG-LunaNeural    Singapore English
DEFAULT_VOICE = "en-US-JennyNeural"

# Fish Audio voices from its public voice library. --voice takes one of these names
# or any voice id from fish.audio (the 32-character id in a voice page's URL).
FISH_VOICES = {
    "hannah": "9a9cf47702da476aa4629e2506d4a857",  # friendly, clear, teacher-like (default)
    "paula": "c2623f0c075b4492ac367989aee1576f",   # friendly, articulate
    "laura": "e3cd384158934cc9a01029cd7d278634",   # warm, calm
    "gigi": "091cad5003ed4e90826a92e1fadde278",    # bubbly, energetic
}
FISH_VOICE = "hannah"
FISH_MODEL = "fish-audio/s2.1-pro-free:free"
OPENROUTER_URL = "https://openrouter.ai/api/v1"
OPENROUTER_KEY_ENV = "OPENROUTER_API_KEY"

# Kokoro voices (American English): af_heart (default, warmest), af_bella, af_nicole, af_sky.
KOKORO_VOICE = "af_heart"
KOKORO_URL = "http://localhost:8880/v1"
# Kokoro already sounds lively, so it gets only half of each style's speed-up.
KOKORO_STYLE_SPEED = 0.5

ENGINES = ("edge", "fish", "kokoro")


class Style(NamedTuple):
    """How a phrase is delivered. rate is a percent change, pitch is a shift in Hz."""
    rate: str = "+0%"
    pitch: str = "+0Hz"


PLAYFUL = Style("+25%", "+12Hz")   # questions and invitations: bouncy
EXCITED = Style("+30%", "+20Hz")   # praise and cheers: bright and fast
GENTLE = Style("+15%", "+0Hz")     # "oops" and hints: warm, still quick
CALM = Style("+15%", "-5Hz")       # goodbye

# How Fish is told to deliver each style (written before the line in square brackets).
FISH_TONES = {
    PLAYFUL: "playful, cheerful",
    EXCITED: "excited, delighted",
    GENTLE: "gentle, warm, encouraging",
    CALM: "warm, soft",
}


class SpeechError(RuntimeError):
    def __init__(self, message, status=None):
        super().__init__(message)
        self.status = status


def _env_value(name):
    """A setting from the environment, or else from backend/.env (NAME=value lines)."""
    if os.environ.get(name, "").strip():
        return os.environ[name].strip()
    env = pathlib.Path(__file__).parent / ".env"
    if env.exists():
        for line in env.read_text(encoding="utf-8").splitlines():
            key, sep, value = line.partition("=")
            if sep and key.strip() == name:
                return value.strip().strip('"').strip("'")
    return ""


def _percent(text):
    return int(text.strip().rstrip("%"))


def _hz(text):
    return int(text.strip().rstrip("Hz"))


class Speaker:
    def __init__(self, voice=None, rate="+0%", pitch="+0Hz",
                 cache_dir=pathlib.Path(__file__).parent / ".tts_cache", mute=False,
                 engine="edge", kokoro_url=KOKORO_URL):
        # rate and pitch here are extra adjustments added on top of each phrase's style.
        if engine not in ENGINES:
            raise ValueError(f"unknown voice engine {engine!r}, pick one of {ENGINES}")
        self.engine = engine
        if engine == "fish":
            self.voice_name = voice or FISH_VOICE
            self.voice = FISH_VOICES.get(self.voice_name.lower(), self.voice_name)
        else:
            self.voice = self.voice_name = voice or (KOKORO_VOICE if engine == "kokoro" else DEFAULT_VOICE)
        self.edge_voice = self.voice if engine == "edge" else DEFAULT_VOICE  # also Fish's fallback
        self.kokoro_url = kokoro_url.rstrip("/")
        self.api_key = _env_value(OPENROUTER_KEY_ENV) if engine == "fish" else ""
        self.rate, self.pitch = rate, pitch
        self._http = None
        self._fish_pause_until = 0.0  # while rate-limited or offline, Fish lines fall back to edge
        self._fish_off = False        # bad key or model gone: edge for the rest of the run
        # Lines needed right now (not cached yet). Pre-loading pauses while there are any,
        # so a line the child is waiting for never queues behind background work.
        self._live = 0
        self._no_live = asyncio.Event()
        self._no_live.set()
        self.cache_dir = pathlib.Path(cache_dir)
        self.cache_dir.mkdir(exist_ok=True)
        self.mute = mute
        self._locks = {}
        self._cut = 0  # goes up on every stop(), so a line that was still loading isn't played
        if not mute:
            import pygame  # imported here so --mute works without it
            pygame.mixer.init()
            self._pygame = pygame

    # ------------------------------------------------------------ making lines

    def _job(self, text, style=None, engine=None):
        """Where a line is cached and how to make it: (path, make(out_path) coroutine)."""
        engine = engine or self.engine
        style = style or Style()
        extra = _percent(self.rate)
        if engine == "edge":
            rate = f"{_percent(style.rate) + extra:+d}%"
            pitch = f"{_hz(style.pitch) + _hz(self.pitch):+d}Hz"
            key = f"{self.edge_voice}|{rate}|{pitch}|{text}"
            make = lambda out: self._edge(text, rate, pitch, out)
        elif engine == "kokoro":
            rate = f"{round(_percent(style.rate) * KOKORO_STYLE_SPEED) + extra:+d}%"
            body = {"model": "kokoro", "input": text, "voice": self.voice,
                    "response_format": "mp3", "speed": min(4.0, max(0.25, 1 + _percent(rate) / 100))}
            key = f"kokoro|{self.voice}|{rate}|{text}"
            make = lambda out: self._post_speech(f"{self.kokoro_url}/audio/speech", body, {}, out)
        else:  # fish: the emotion comes from the direction, not from speeding up
            tone = FISH_TONES.get(style)
            spoken = f"[{tone}] {text}" if tone else text
            body = {"model": FISH_MODEL, "input": spoken, "voice": self.voice,
                    "response_format": "mp3", "speed": min(2.0, max(0.5, 1 + extra / 100))}
            key = f"fish|{FISH_MODEL}|{self.voice}|{body['speed']}|{spoken}"
            headers = {"Authorization": f"Bearer {self.api_key}"}
            make = lambda out: self._post_speech(f"{OPENROUTER_URL}/audio/speech", body, headers, out)
        path = self.cache_dir / (hashlib.sha1(key.encode()).hexdigest()[:16] + ".mp3")
        return path, make

    async def _ensure(self, job):
        path, make = job
        # One request per phrase, even if pre-loading and speaking ask for it at the same time.
        lock = self._locks.setdefault(path, asyncio.Lock())
        async with lock:
            if not path.exists():
                tmp = path.with_suffix(".part")
                await make(tmp)
                tmp.replace(path)
        return path

    async def _edge(self, text, rate, pitch, out_path):
        import edge_tts  # imported here so the other engines work without it
        await edge_tts.Communicate(text, self.edge_voice, rate=rate, pitch=pitch).save(str(out_path))

    async def _session(self):
        if self._http is None or self._http.closed:
            import aiohttp
            self._http = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=30))
        return self._http

    async def _post_speech(self, url, body, headers, out_path):
        """OpenAI-style /audio/speech: JSON in, audio bytes out."""
        http = await self._session()
        async with http.post(url, json=body, headers=headers) as resp:
            if resp.status != 200:
                raise SpeechError(f"{resp.status}: {(await resp.text())[:200]}", resp.status)
            data = await resp.read()
        if not data:
            raise SpeechError("no audio came back")
        out_path.write_bytes(data)

    # ------------------------------------------------------------ fish fallback

    def _fish_ready(self):
        return not self._fish_off and time.monotonic() >= self._fish_pause_until

    def _fish_failed(self, err):
        status = getattr(err, "status", None)
        if status in (401, 402, 403, 404):
            self._fish_off = True
            print(f"  [!!] Fish voice refused ({err}). Using the edge voice for the rest of this run.")
        elif status == 429:
            print("  [!!] Free Fish voice limit reached (about 50 new lines a day, 20 a minute). "
                  "Using the edge voice for a minute. Lines already made still play in Fish.")
            self._fish_pause_until = time.monotonic() + 60
        else:
            print(f"  [!!] Fish voice unavailable ({err or type(err).__name__}). Using the edge voice for now.")
            self._fish_pause_until = time.monotonic() + 20

    async def check(self):
        """Return None if the voice engine is ready, or a message saying what to do."""
        if self.mute or self.engine == "edge":
            return None
        try:
            http = await self._session()
            if self.engine == "fish":
                if not self.api_key:
                    return (f"No {OPENROUTER_KEY_ENV} set, so the edge voice will be used. Get a free key at\n"
                            f"     https://openrouter.ai/settings/keys and put  {OPENROUTER_KEY_ENV}=your-key  in backend/.env")
                async with http.get(f"{OPENROUTER_URL}/key",
                                    headers={"Authorization": f"Bearer {self.api_key}"}) as resp:
                    if resp.status == 200:
                        return None
                    self._fish_off = True
                    return f"OpenRouter didn't accept the API key ({resp.status}). Using the edge voice."
            async with http.get(f"{self.kokoro_url}/models") as resp:
                if resp.status == 200:
                    return None
                return f"Kokoro server at {self.kokoro_url} answered {resp.status}."
        except Exception:
            if self.engine == "fish":
                return "Can't reach OpenRouter (no internet?). Using the edge voice until it's back."
            return (f"Can't reach the Kokoro server at {self.kokoro_url}. Start Docker Desktop, then\n"
                    "     docker start kokoro     (or run without --tts kokoro to use edge-tts)")

    async def close(self):
        if self._http is not None and not self._http.closed:
            await self._http.close()

    # ------------------------------------------------------------ pre-loading

    async def prepare(self, phrases, background=False):
        """Make phrases ahead of time so the first time they're said has no delay.
        phrases: list of (text, Style) pairs. background: the big list of every line."""
        if self.mute:
            return
        engine = self.engine
        if engine == "fish":
            if background:
                # The free tier can't make hundreds of lines, so Fish lines are made when first
                # needed. Pre-load the edge fallback instead (free and unlimited).
                engine = "edge"
            elif not (self.api_key and self._fish_ready()):
                return
        local = engine == "kokoro"
        # Edge and OpenRouter handle many requests at once; local Kokoro makes one at a time.
        sem = asyncio.Semaphore(1 if local else 8)
        failed = []
        jobs = [self._job(t, s, engine) for t, s in phrases]
        todo = [job for job in jobs if not job[0].exists()]
        if local and len(todo) > 20:
            print(f"Making {len(todo)} Kokoro voice lines in the background (only the first run).")

        async def one(job):
            async with sem:
                await self._no_live.wait()  # let a line the child is waiting for go first
                try:
                    await self._ensure(job)
                except Exception as e:  # network hiccup: say() will retry later
                    failed.append(e)

        await asyncio.gather(*(one(job) for job in todo))
        if local and len(todo) > 20 and not failed:
            print("All Kokoro voice lines are ready.")
        if failed:
            why = "is the Kokoro server running?" if local else "no internet?"
            print(f"[!!] {len(failed)} voice lines couldn't be made ({why}). They'll be tried again when needed.")

    # ------------------------------------------------------------ playing

    def stop(self):
        """Cut off whatever is playing now (a new touch came in)."""
        self._cut += 1
        if not self.mute:
            try:
                self._pygame.mixer.music.stop()
            except Exception:
                pass

    async def _get(self, text, style):
        """The cached file for a line, making it if needed. Fish falls back to edge."""
        job = self._job(text, style)
        if self.engine != "fish" or job[0].exists():
            return await self._ensure(job)
        if self.api_key and self._fish_ready():
            try:
                return await self._ensure(job)
            except Exception as e:
                self._fish_failed(e)
        return await self._ensure(self._job(text, style, "edge"))

    async def say(self, text, style=None):
        if self.mute:
            print(f"  [voice] {text}")
            return
        cut = self._cut
        self._live += 1
        self._no_live.clear()
        try:
            path = await self._get(text, style)
        except Exception as e:
            print(f"  (speech unavailable: {e})")
            return
        finally:
            self._live -= 1
            if self._live == 0:
                self._no_live.set()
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
