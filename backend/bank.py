"""Words and sentences the tutor can ask for, filtered to the letters that have tiles.

Spaces are never tiles: a sentence is just a list of words, spelled one word at a time.
"""

import random

from braille import DOTS

WORDS = sorted(set("""
AT IT IS GO TO DO SO OF IF AS IN ON NO AN OR HE HI OH
CAT DOG SAT FIG FOG FAD FED DIG DOT COD COT TEA SEA SIT SET SAD TOE DOE AGE ICE ACE FIT FAT GOT GET TIE FOE GOD
BAD BED HAT HEN JAM JET MAP SUN PIG RUN BOX LOG NET KEY WEB VAN YES ZIP
RAT RAN TAN TEN TIN NOT TON ONE EAR ARE AIR ART SIR SON NOR OAR ORE ANT ANTS
BAT CAB DAB DEAD BEAD ABED ACED CABIN
IDEA GOAT SOFA GATE DATE FACE CODE DOGS CATS FIGS DIET EDIT TIDE SIDE FADE TOAD DICE
RAIN STAR STIR REST ROSE NOSE NOTE TONE SORT TIRE RISE TEAR NEAR RENT NEST SEAT EAST
IRON INTO TOES TIES STONE STORE TRAIN STAIN NOISE RAISE STARE SNORE ROAST TENOR SIREN RINSE
STAIR SAINT SATIN HIS HAS HOT HIT HOSE SHOE SHOT SHIN THIS THE SHE THEN THAN THIN HINT HATS HENS
SHINE THOSE HASTE HOIST
""".split()))

SENTENCES = [
    "THOSE ANTS ATE OATS",
    "THE STONE IS HOT",
    "THE STAIN IS ON HIS SHOE",
    "THOSE HENS SIT ON A NEST",
    "THE ANTS SAT ON A STONE",
    "THE SEA SHONE",
    "THE HEN SAT ON A NEST",
    "SHE HAS TEN HATS",
    "THIS SHOE IS NEAT",
    "I SAT ON THE SEAT",
    "THEN THE HENS ATE",
    "HE HAS A NOTE IN HIS HAT",
    "HIS NOSE IS HOT",
    "THIS IS A HINT",
    "IT IS HOT",
    "SHE HAS A HAT",
    "HE SAT ON IT",
    "THE CAT SAT ON A MAT",
    "THE DOG IS IN THE SUN",
]

FALLBACK_WORDS = ["SAT", "TEN", "HAT", "NET", "SEA", "SIT", "THE", "SHE", "HEN", "NOSE", "SHOE", "STONE", "AT", "IT", "IS", "IN", "ON", "TO"]


def spellable(word, letters):
    return bool(word) and all(ch in letters for ch in word)


def letter_pool(letters):
    return [l for l in sorted(letters) if l in DOTS] or ["A"]


def word_pool(letters, min_len, max_len, tray_slots):
    """Words that fit the tray and the child's length range. Falls back to shorter, simpler words."""
    usable = [w for w in WORDS if spellable(w, letters) and len(w) <= tray_slots]
    in_range = [w for w in usable if min_len <= len(w) <= max_len]
    if in_range:
        return in_range
    if usable:
        return usable
    return [w for w in FALLBACK_WORDS if spellable(w, letters)] or letter_pool(letters)


def sentence_pool(letters, max_len, tray_slots, rng=random):
    """Sentences whose words can all be spelled. Built-in sentences first; if none fit the tiles,
    sentences are made from the word pool so sentence mode always has something to say."""
    fitting = [
        s for s in SENTENCES
        if all(spellable(w, letters) and len(w) <= min(max_len, tray_slots) for w in s.split())
    ]
    if fitting:
        return fitting
    words = [w for w in word_pool(letters, 1, min(max_len, tray_slots), tray_slots)]
    if not words:
        return [" ".join(letter_pool(letters))]
    made = set()
    for _ in range(40):
        size = rng.choice([2, 3])
        made.add(" ".join(rng.choice(words) for _ in range(size)))
        if len(made) >= 12:
            break
    return sorted(made)
