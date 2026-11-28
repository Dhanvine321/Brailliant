"""Saves what the tutor learns about each child to a small JSON file, so mix-ups and
letter accuracy survive a restart. Everything stays on this laptop."""

import json
import pathlib
import threading

DEFAULT_PATH = pathlib.Path(__file__).parent / "data" / "store.json"


class Store:
    def __init__(self, path=DEFAULT_PATH):
        self.path = pathlib.Path(path)
        self.lock = threading.Lock()
        self.data = {"letterStats": {}, "confusions": {}, "settings": {}}
        if self.path.exists():
            try:
                self.data.update(json.loads(self.path.read_text(encoding="utf-8")))
            except (OSError, ValueError):
                pass  # unreadable file: start fresh rather than crash the tutor

    def save(self):
        with self.lock:
            self.path.parent.mkdir(parents=True, exist_ok=True)
            tmp = self.path.with_suffix(".tmp")
            tmp.write_text(json.dumps(self.data, indent=2), encoding="utf-8")
            tmp.replace(self.path)

    # letter stats: letter -> {attempts, correct, lastPracticed}
    def letter_stats(self, child_id):
        return self.data["letterStats"].setdefault(child_id, {})

    # confusions: "expected>placed" -> {expected, placed, count}
    def confusions(self, child_id):
        return self.data["confusions"].setdefault(child_id, {})

    def settings(self, child_id, defaults):
        saved = self.data["settings"].get(child_id, {})
        return {**defaults, **saved, "childId": child_id}

    def save_settings(self, child_id, settings):
        self.data["settings"][child_id] = {k: v for k, v in settings.items() if k != "childId"}
        self.save()
