"""Picks what the tutor asks next, and suggests a mode for each child.

This is a simple learner model, not a large language model: it keeps a per-letter record of
how often the child is right, and turns that into weights. Nothing leaves the laptop.

  comfort mode    favours letters the child gets wrong or has not mastered yet
  difficult mode  favours letters with more dots, so the work stretches the child

To swap in an AI model later, replace recommend() and summarise(); the rest of the app
only sees the dictionaries they return.
"""

from braille import DOTS

COMFORT = "comfort"
DIFFICULT = "difficult"
DIFFICULTIES = (COMFORT, DIFFICULT)

MIN_ATTEMPTS = 2      # fewer attempts than this and a letter counts as unknown
CONFIDENT = 0.85      # accuracy above this (with enough attempts) means ready for a harder mode
STRUGGLING = 0.6      # accuracy below this means go gentler


def letter_weakness(stats, letter):
    """0 = fine, 1 = always wrong. Unknown letters get a middle value so they still come up."""
    s = stats.get(letter)
    if not s or s["attempts"] < MIN_ATTEMPTS:
        return 0.5
    return 1 - s["correct"] / s["attempts"]


def item_weight(item, difficulty, stats):
    """Weight for a letter, word or sentence. Higher means more likely to be picked next."""
    letters = [ch for ch in item if ch in DOTS]
    if not letters:
        return 1.0
    if difficulty == DIFFICULT:
        return 1 + sum(len(DOTS[ch]) for ch in letters) / len(letters)
    # Comfort: practise the letters the child finds hard, but keep easy ones in the mix.
    return 1 + 4 * sum(letter_weakness(stats, ch) for ch in letters) / len(letters)


def choose(items, difficulty, stats, previous, rng):
    """Weighted pick that never repeats the item just asked."""
    choices = [i for i in items if i != previous] or list(items)
    weights = [item_weight(i, difficulty, stats) for i in choices]
    return rng.choices(choices, weights)[0]


def _accuracy(stats):
    attempts = sum(s["attempts"] for s in stats.values())
    correct = sum(s["correct"] for s in stats.values())
    return (correct / attempts if attempts else None), attempts


def focus_letters(stats, confusions, limit=3):
    """The letters most worth practising: lowest accuracy first, then letters in the top mix-ups."""
    known = [(letter_weakness(stats, l), l) for l in stats if stats[l]["attempts"] >= MIN_ATTEMPTS]
    weakest = [l for w, l in sorted(known, reverse=True) if w > 0][:limit]
    top_pairs = sorted(confusions.values(), key=lambda c: -c["count"])[:2]
    for pair in top_pairs:
        for l in (pair["expected"], pair["placed"]):
            if l not in weakest and len(weakest) < limit + 1:
                weakest.append(l)
    return weakest


def recommend(stats, confusions):
    """Suggests a mode and difficulty from what the child has practised so far."""
    accuracy, attempts = _accuracy(stats)
    if accuracy is None:
        return {
            "mode": "letter_drill",
            "difficulty": COMFORT,
            "reason": "No practice yet. Start gently with single letters in comfort mode.",
        }
    pct = round(accuracy * 100)
    if accuracy >= CONFIDENT and attempts >= 20:
        return {
            "mode": "sentence",
            "difficulty": DIFFICULT,
            "reason": f"Right {pct}% of the time over {attempts} tries. Ready for difficult mode with sentences.",
        }
    if accuracy < STRUGGLING:
        return {
            "mode": "letter_drill",
            "difficulty": COMFORT,
            "reason": f"Right {pct}% of the time. Comfort mode with single letters will build confidence.",
        }
    return {
        "mode": "spelling",
        "difficulty": COMFORT,
        "reason": f"Right {pct}% of the time. Comfort mode with words will target the letters that need work.",
    }


def summarise(child_id, stats, confusions, now_iso):
    """A short parent-facing summary, in the shape the frontend's ParentSummary expects."""
    rec = recommend(stats, confusions)
    focus = focus_letters(stats, confusions)
    parts = [rec["reason"]]
    if focus:
        parts.append(f"Focus letters: {', '.join(focus)}.")
    top = sorted(confusions.values(), key=lambda c: -c["count"])[:1]
    if top:
        t = top[0]
        parts.append(f"Most common mix-up: placed {t['placed']} when asked for {t['expected']} ({t['count']} times).")
    return {
        "childId": child_id,
        "generatedAt": now_iso,
        "text": " ".join(parts),
        "focusLetters": focus,
        "recommendation": {"mode": rec["mode"], "difficulty": rec["difficulty"]},
    }
