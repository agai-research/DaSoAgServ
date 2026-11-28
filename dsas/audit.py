"""Empirical auditing of privacy loss and reconstruction attacks."""
from __future__ import annotations
import math
from typing import Callable, Tuple

import numpy as np
from scipy.stats import beta as beta_dist


def clopper_pearson(k: int, n: int, alpha: float = 0.05) -> Tuple[float, float]:
    lo = 0.0 if k == 0 else beta_dist.ppf(alpha / 2, k, n - k + 1)
    hi = 1.0 if k == n else beta_dist.ppf(1 - alpha / 2, k + 1, n - k)
    return float(lo), float(hi)


def eps_lower_bound(out0: np.ndarray, out1: np.ndarray, alpha: float = 0.05, delta: float = 0.0,
                    rng_seed: int = 0) -> float:
    """Empirical eps lower bound from a distinguishing test between two worlds.

    out0: test statistics in the world without the target, out1: with the target.
    The samples are split in two halves: the threshold and the direction of the
    test are chosen on the first half (point estimate), and the Clopper-Pearson
    bound is computed on the second half only, so that the selection of the
    threshold does not inflate the bound (no multiple-testing bias).
    eps >= log((1 - delta - FNR_hi) / FPR_hi).
    """
    rng = np.random.default_rng(rng_seed)
    o0, o1 = rng.permutation(np.asarray(out0)), rng.permutation(np.asarray(out1))
    h0, h1 = len(o0) // 2, len(o1) // 2
    a0, b0, a1, b1 = o0[:h0], o0[h0:], o1[:h1], o1[h1:]
    best, choice = -np.inf, None
    for t in np.unique(np.quantile(np.concatenate([a0, a1]), np.linspace(0.01, 0.99, 99))):
        for flip in (False, True):
            fpr = np.mean(a0 > t) if not flip else np.mean(a1 <= t)
            fnr = np.mean(a1 <= t) if not flip else np.mean(a0 > t)
            est = math.log(max(1e-9, 1 - delta - fnr) / max(fpr, 1.0 / len(a0)))
            if est > best:
                best, choice = est, (t, flip)
    t, flip = choice
    n0, n1 = len(b0), len(b1)
    fp, fn = int(np.sum(b0 > t)), int(np.sum(b1 <= t))
    fpr_hi = clopper_pearson(fp, n0, alpha)[1]
    fnr_hi = clopper_pearson(fn, n1, alpha)[1]
    a, bb = (fpr_hi, fnr_hi) if not flip else (fnr_hi, fpr_hi)
    num = 1 - delta - bb
    return max(0.0, math.log(num / a)) if num > 0 and a > 0 else 0.0


def reconstruction_attack(n: int, m: int, answer: Callable[[np.ndarray], np.ndarray],
                          secret: np.ndarray, rng: np.random.Generator) -> float:
    """Linear reconstruction (Dinur–Nissim style): m random subset-sum queries,
    least-squares solution rounded to {0,1}. Returns the fraction of secret bits recovered."""
    Q = (rng.random((m, n)) < 0.5).astype(float)
    y = answer(Q)
    x_hat, *_ = np.linalg.lstsq(Q, y, rcond=None)
    rec = (x_hat > 0.5).astype(int)
    return float(np.mean(rec == secret))
