"""Release mechanisms behind the gates and their guarantees (Definition 3)."""
from __future__ import annotations
from typing import Dict, Hashable, List, Tuple

import numpy as np


def laplace(values: Dict[Hashable, float], sens: float, eps: float, rng: np.random.Generator) -> Dict[Hashable, float]:
    """Laplace mechanism: eps-DP for l1-sensitivity `sens` per coordinate set."""
    scale = sens / eps
    return {k: float(v + rng.laplace(0.0, scale)) for k, v in values.items()}


def laplace_expected_abs_error(sens: float, eps: float) -> float:
    """Mean absolute value of Laplace(sens/eps) noise (Theorem 3(b))."""
    return sens / eps


def thresholded(counts: Dict[Hashable, float], values: Dict[Hashable, float], theta: int) -> Dict[Hashable, float]:
    """Releases only the cells covering at least theta units."""
    return {k: values[k] for k, c in counts.items() if c >= theta}


def differencing_ok(new_sets: List[frozenset], history: List[frozenset], theta: int) -> bool:
    """No two released query sets may differ by fewer than theta units."""
    for s in new_sets:
        for h in history:
            if 0 < len(s ^ h) < theta:
                return False
    return True
