"""Braille facts. Everything the tutor says about dots comes from this table,
never from guesswork, so feedback is always correct."""

# Standard 6-dot braille cell:
#   1 o o 4
#   2 o o 5
#   3 o o 6
DOTS = {
    "A": (1,),          "B": (1, 2),        "C": (1, 4),
    "D": (1, 4, 5),     "E": (1, 5),        "F": (1, 2, 4),
    "G": (1, 2, 4, 5),  "H": (1, 2, 5),     "I": (2, 4),
    "J": (2, 4, 5),     "K": (1, 3),        "L": (1, 2, 3),
    "M": (1, 3, 4),     "N": (1, 3, 4, 5),  "O": (1, 3, 5),
    "P": (1, 2, 3, 4),  "Q": (1, 2, 3, 4, 5), "R": (1, 2, 3, 5),
    "S": (2, 3, 4),     "T": (2, 3, 4, 5),  "U": (1, 3, 6),
    "V": (1, 2, 3, 6),  "W": (2, 4, 5, 6),  "X": (1, 3, 4, 6),
    "Y": (1, 3, 4, 5, 6), "Z": (1, 3, 5, 6),
}


def _join(nums):
    """(1,) -> '1', (1, 4) -> '1 and 4', (1, 4, 5) -> '1, 4 and 5'."""
    parts = [str(n) for n in sorted(nums)]
    if len(parts) == 1:
        return parts[0]
    return ", ".join(parts[:-1]) + " and " + parts[-1]


def dots_phrase(letter):
    """'dot 1' or 'dots 1, 4 and 5'."""
    nums = DOTS[letter]
    return ("dot " if len(nums) == 1 else "dots ") + _join(nums)


def difference_hint(pressed, target):
    """Explain how the target differs from what was pressed, in dot terms.
    Example: difference_hint('F', 'D') -> 'D also has dot 5, but not dot 2.'"""
    p, t = set(DOTS[pressed]), set(DOTS[target])
    missing = t - p   # dots the target has that the pressed letter lacks
    extra = p - t     # dots the pressed letter has that the target lacks

    def word(s):
        return "dot" if len(s) == 1 else "dots"

    if missing and extra:
        return f"{target} also has {word(missing)} {_join(missing)}, but not {word(extra)} {_join(extra)}."
    if missing:
        return f"{target} also has {word(missing)} {_join(missing)}."
    return f"{target} doesn't have {word(extra)} {_join(extra)}."
