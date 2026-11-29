"""What the tutor says: cheerful but very short, for a quick demo.
Every dot fact comes from braille.py, never from guesswork.

Lines are chosen deterministically from the word or letter (not at random), so every line
the guide can say can be pre-loaded and plays instantly.
"""

import bank
from braille import dots_phrase
from speech import CALM, EXCITED, GENTLE, PLAYFUL

GREETING = "Hi explorer! Let's go!"
GOODBYE = "Bye explorer!"

PRAISE = ["Woohoo!", "High five!", "Yay!", "Super!"]
OOPS = ["Oops!", "Uh oh!", "So close!"]
# Said when the child gets it right after a wrong touch: a little different, for trying again.
FIXED = ["There it is!", "You found it!", "Nice fix!"]

LETTER_NAMES = {
    "A": "ay", "B": "bee", "C": "see", "D": "dee", "E": "ee", "F": "eff", "G": "jee",
    "H": "aych", "I": "eye", "J": "jay", "K": "kay", "L": "el", "M": "em", "N": "en",
    "O": "oh", "P": "pee", "Q": "cue", "R": "are", "S": "ess", "T": "tee", "U": "you",
    "V": "vee", "W": "double you", "X": "ex", "Y": "why", "Z": "zee",
}
# Letters that sound wrong when stretched (E becomes "eeeeee"), so they are said plainly.
NOT_STRETCHED = {"E", "A", "I"}


def _pick(options, key):
    """Same input, same line: varied across words, but cacheable."""
    return options[sum(map(ord, key)) % len(options)]


def drag(letter):
    """'D' -> 'Deeeeee'. The last sound of the letter name is held out."""
    if letter in NOT_STRETCHED or letter not in LETTER_NAMES:
        return letter
    name = LETTER_NAMES[letter]
    return (name[:-1] + name[-1] * 5).capitalize()


def spell_out(word):
    return ", ".join(word)


def word_prompt(word):
    """'SHE: S, H, E!', or just 'A!' for a one-letter word."""
    return f"{word}!" if len(word) == 1 else f"{word}: {spell_out(word)}!"


def challenge_text(word, mode, hints, sentence=None):
    """What the guide says when it asks for something. sentence: (words, index) in sentence mode.
    Words are spelled out once; after that the guide only reacts to touches."""
    if mode == "letter_drill":
        hint = f" {dots_phrase(word).capitalize()}." if hints else ""
        return f"Find {drag(word)}!{hint}"
    letters = word_prompt(word)
    if sentence is not None:
        words, index = sentence
        if index == 0:
            spoken = " ".join(w if w == "I" else w.lower() for w in words)
            return f"{spoken[0].upper() + spoken[1:]}. {letters}"
        return letters
    return f"Spell {letters}"


def letter_yes(letter, fixed=False):
    """A right letter inside a word (not the last one). fixed: right after a wrong touch."""
    return f"{_pick(FIXED, letter)} {letter}!" if fixed else f"Yes, {letter}!"


def correct_text(word, sentence=None, fixed=False):
    """The whole word (or letter) is done. fixed: the last letter came right after a wrong touch."""
    yes = f"{_pick(FIXED, word)} {word}!" if fixed else f"Yes, {word}!"
    if sentence is not None and sentence[1] == len(sentence[0]) - 1:
        return f"{yes} Sentence done!"
    if sentence is not None:
        return yes
    return f"{yes} Keep it up!" if fixed else f"{yes} {_pick(PRAISE, word)}"


def wrong_letter_text(word, index, placed, hints=True):
    """The child touched the wrong block. The word waits for the right one.
    With hints on, the guide also says which dots the right letter has."""
    expected = word[index]
    hint = f"{expected} is {dots_phrase(expected)}." if hints else f"Find {expected}!"
    return f"{_pick(OOPS, placed + expected)} That's {placed}. {hint}"


def preload_phrases(letters, tray_slots):
    """Every line the guide can say with these tiles, so nothing waits on the network.
    Ordered by what is heard first: each mode's prompts, then praise, then the many
    wrong-letter combinations. With local Kokoro the lines are made in this order."""
    words = [w for w in bank.WORDS if bank.spellable(w, letters) and len(w) <= tray_slots]
    sentences = [s.split() for s in bank.SENTENCES
                 if all(bank.spellable(w, letters) and len(w) <= tray_slots for w in s.split())]
    sentence_words = sorted({w for s in sentences for w in s})

    prompts = [(GREETING, EXCITED), (GOODBYE, CALM)]
    praise, oops = [], []
    for l in letters:
        for hints in (False, True):  # hints are off by default, so those lines come first
            prompts.append((challenge_text(l, "letter_drill", hints), PLAYFUL))
    for s in sentences:
        prompts.append((challenge_text(s[0], "sentence", True, (s, 0)), PLAYFUL))
    for w in words:
        prompts.append((challenge_text(w, "spelling", True), PLAYFUL))
    for w in sentence_words:
        prompts.append((word_prompt(w), PLAYFUL))

    for l in letters:
        for fixed in (False, True):
            praise.append((letter_yes(l, fixed), EXCITED))
            praise.append((correct_text(l, fixed=fixed), EXCITED))
    for w in words:
        for fixed in (False, True):
            praise.append((correct_text(w, fixed=fixed), EXCITED))
    for w in sentence_words:
        for fixed in (False, True):
            praise.append((correct_text(w, ([w, w], 0), fixed), EXCITED))
            praise.append((correct_text(w, ([w], 0), fixed), EXCITED))

    for hints in (False, True):
        for l in letters:
            for other in letters:
                if other != l:
                    oops.append((wrong_letter_text(l, 0, other, hints), GENTLE))

    seen, phrases = set(), []
    for item in prompts + praise + oops:
        if item not in seen:
            seen.add(item)
            phrases.append(item)
    return phrases
