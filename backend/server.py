"""HTTP API for the parent app (frontend/). Runs in the same process as the tutor, so the
parent app can start a session and the hardware (or keyboard) plays the same session.

Endpoints (all JSON, under /api):
  GET  /api/tray-config
  GET  /api/children/{id}/letter-stats
  GET  /api/children/{id}/confusions
  GET  /api/children/{id}/summary
  GET  /api/children/{id}/settings            PUT the same path to save
  GET  /api/children/{id}/live-session        the child's running session, or null
  POST /api/sessions                          {childId, mode}
  POST /api/sessions/{id}/stop
  POST /api/sessions/{id}/tiles               {slots, submit}
  GET  /api/sessions/{id}/events              Server-Sent Events stream
"""

import asyncio
import json
import uuid
from datetime import datetime, timezone

from aiohttp import web

import recommender
from session import MODES, Session
from store import Store

TRAY_SLOTS = 5
PACES = ("slow", "normal", "fast")
DEFAULT_SETTINGS = {
    "mode": "spelling",
    "wordLengthMin": 2,
    "wordLengthMax": 3,
    "hintsEnabled": False,
    "pace": "normal",
    "activeWordListId": None,
    "difficulty": recommender.COMFORT,
}


class Manager:
    """Keeps track of sessions. The hardware and keyboard always drive the most recent running one."""

    def __init__(self, speaker, store, letters, tray_slots=TRAY_SLOTS, on_result=None):
        self.speaker = speaker
        self.store = store
        self.letters = letters
        self.tray_slots = tray_slots
        self.on_result = on_result or (lambda correct: None)
        self.sessions = {}
        self.current = None

    def running_for(self, child_id):
        for s in reversed(list(self.sessions.values())):
            if s.child_id == child_id and s.status != "ended":
                return s
        return None

    def settings_for(self, child_id):
        return self.store.settings(child_id, DEFAULT_SETTINGS)

    def start(self, child_id, mode=None, difficulty=None):
        for s in list(self.sessions.values()):
            if s.status != "ended":
                s.quit()  # one session at a time; the new one takes over the tray
        settings = self.settings_for(child_id)
        if difficulty:
            settings["difficulty"] = difficulty
        chosen = mode or settings["mode"]
        session = Session(
            f"s-{uuid.uuid4().hex[:10]}", child_id, chosen, settings, self.store, self.speaker,
            self.tray_slots, self.letters, on_result=self.on_result,
        )
        self.sessions[session.id] = session
        self.current = session
        session.task = asyncio.create_task(session.run())
        return session

    async def stop(self, session):
        session.quit()
        try:
            await asyncio.wait_for(session.task, 20)
        except (asyncio.TimeoutError, asyncio.CancelledError):
            pass
        return session

    def handle_input(self, msg):
        """Hardware or keyboard input. msg is a tuple such as ("tile", "D") or ("repeat",)."""
        s = self.current
        if s is None or s.status == "ended":
            return
        kind = msg[0]
        if kind == "tile":
            s.tile(msg[1])
        elif kind == "repeat":
            s.repeat()
        elif kind == "quit":
            s.quit()


# ---------------------------------------------------------------- handlers

def _json(data, status=200):
    return web.json_response(data, status=status, dumps=lambda o: json.dumps(o))


def _letters_list(stats):
    return [
        {"letter": l, "attempts": s["attempts"], "correct": s["correct"], "lastPracticed": s.get("lastPracticed")}
        for l, s in sorted(stats.items())
    ]


def _sanitise_settings(body, tray_slots):
    current = dict(DEFAULT_SETTINGS)
    if body.get("mode") in MODES:
        current["mode"] = body["mode"]
    if body.get("pace") in PACES:
        current["pace"] = body["pace"]
    if body.get("difficulty") in recommender.DIFFICULTIES:
        current["difficulty"] = body["difficulty"]
    lo = min(max(int(body.get("wordLengthMin", 1)), 1), tray_slots)
    hi = min(max(int(body.get("wordLengthMax", tray_slots)), 1), tray_slots)
    current["wordLengthMin"], current["wordLengthMax"] = min(lo, hi), hi
    current["hintsEnabled"] = bool(body.get("hintsEnabled", False))
    current["activeWordListId"] = body.get("activeWordListId")
    return current


def build_app(manager):
    app = web.Application()
    store = manager.store

    async def tray_config(request):
        return _json({"availableLetters": manager.letters, "traySlots": manager.tray_slots})

    async def letter_stats(request):
        return _json(_letters_list(store.letter_stats(request.match_info["cid"])))

    async def confusions(request):
        rows = list(store.confusions(request.match_info["cid"]).values())
        return _json(sorted(rows, key=lambda c: -c["count"]))

    async def summary(request):
        cid = request.match_info["cid"]
        return _json(recommender.summarise(
            cid, store.letter_stats(cid), store.confusions(cid), datetime.now(timezone.utc).isoformat()
        ))

    async def get_settings(request):
        return _json(manager.settings_for(request.match_info["cid"]))

    async def put_settings(request):
        cid = request.match_info["cid"]
        body = await request.json()
        clean = _sanitise_settings(body, manager.tray_slots)
        store.save_settings(cid, clean)
        # A running session picks up hints and pace straight away (mode and word lengths
        # change what is asked, so they apply from the next session).
        running = manager.running_for(cid)
        if running:
            running.settings["hintsEnabled"] = clean["hintsEnabled"]
            running.settings["pace"] = clean["pace"]
        return _json({**clean, "childId": cid})

    async def live_session(request):
        s = manager.running_for(request.match_info["cid"])
        return _json(s.snapshot() if s else None)

    async def start_session(request):
        body = await request.json()
        child_id = body.get("childId")
        if not child_id:
            return _json({"error": "childId is required"}, 400)
        mode = body.get("mode") if body.get("mode") in MODES else None
        s = manager.start(child_id, mode)
        s.task.add_done_callback(lambda _t, s=s: print("\n" + s.summary() + "\n"))
        try:  # so the reply already shows the first word
            await asyncio.wait_for(s.ready.wait(), 5)
        except asyncio.TimeoutError:
            pass
        return _json(s.snapshot())

    def session_or_404(request):
        s = manager.sessions.get(request.match_info["sid"])
        if s is None:
            raise web.HTTPNotFound(text=json.dumps({"error": "That session has already ended."}))
        return s

    async def stop_session(request):
        s = session_or_404(request)
        await manager.stop(s)
        return _json(s.snapshot())

    async def set_tiles(request):
        s = session_or_404(request)
        if s.status == "ended":
            return _json({"error": "That session has already ended."}, 410)
        body = await request.json()
        s.set_tray(body.get("slots", []), bool(body.get("submit", False)))
        return _json({"ok": True})

    async def events(request):
        s = session_or_404(request)
        if s.status == "ended":
            return _json({"error": "That session has already ended."}, 404)
        resp = web.StreamResponse(headers={"Content-Type": "text/event-stream", "Cache-Control": "no-cache"})
        await resp.prepare(request)
        q = s.subscribe()
        try:
            while True:
                event = await q.get()
                await resp.write(f"data: {json.dumps(event)}\n\n".encode())
                if event["type"] == "status" and event["status"] == "ended":
                    break
        except (ConnectionResetError, asyncio.CancelledError):
            pass
        finally:
            s.unsubscribe(q)
        return resp

    app.add_routes([
        web.get("/api/tray-config", tray_config),
        web.get("/api/children/{cid}/letter-stats", letter_stats),
        web.get("/api/children/{cid}/confusions", confusions),
        web.get("/api/children/{cid}/summary", summary),
        web.get("/api/children/{cid}/settings", get_settings),
        web.put("/api/children/{cid}/settings", put_settings),
        web.get("/api/children/{cid}/live-session", live_session),
        web.post("/api/sessions", start_session),
        web.post("/api/sessions/{sid}/stop", stop_session),
        web.post("/api/sessions/{sid}/tiles", set_tiles),
        web.get("/api/sessions/{sid}/events", events),
    ])
    return app


async def start_http(manager, port):
    runner = web.AppRunner(build_app(manager))
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", port)
    await site.start()
    return runner
