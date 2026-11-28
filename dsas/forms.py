"""Release forms (Definition 1) and labels (Definition 2).

Forms are ordered from most to least revealing:
raw > thresholded aggregate > DP aggregate > public.
A label maps each domain whose data an artifact carries to a form.
"""
from __future__ import annotations
from typing import Dict, Iterable, Mapping

RAW, THRESH, DP, PUBLIC = 3, 2, 1, 0
FORMS = (PUBLIC, DP, THRESH, RAW)
NAME = {RAW: "raw", THRESH: "thresholded", DP: "dp", PUBLIC: "public"}

Label = Dict[str, int]  # domain -> form


def join(*labels: Mapping[str, int]) -> Label:
    """Pointwise join of labels (label of an operation output)."""
    out: Label = {}
    for lab in labels:
        for d, f in lab.items():
            out[d] = max(out.get(d, PUBLIC), f)
    return out


def lower(label: Mapping[str, int], owners: Iterable[str], form: int) -> Label:
    """Label of a gate output: the entries of the owners are lowered to `form`."""
    out = dict(label)
    for d in owners:
        if d in out:
            if form > out[d]:
                raise ValueError("a gate can only lower a label")
            out[d] = form
    return out


def is_raw_for(label: Mapping[str, int], d: str) -> bool:
    return label.get(d, PUBLIC) == RAW


def pretty(label: Mapping[str, int]) -> str:
    return "{" + ", ".join(f"{d}:{NAME[f]}" for d, f in sorted(label.items())) + "}"
