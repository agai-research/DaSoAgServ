"""The running example of the article as a concrete federation (benchmark
DSAS-AgenticWorkflow, base family): six domains, their data, envelopes,
locations and the workflow S1–S7 of goal G."""
from __future__ import annotations
import json
import os
from typing import Dict

import pandas as pd

from . import forms as F
from .federation import Envelope, Federation, Location

DATA = os.path.join(os.path.dirname(__file__), "..", "data", "processed")

DOMAINS = {
    "d1": "public-health agency (Country A)",
    "d2": "hospital network A (eICU, Midwest+Northeast)",
    "d3": "hospital network B (eICU, South+West)",
    "d4": "laboratory consortium (Synthea COVID-19 tests)",
    "d5": "mobility operator (trips FR-BE)",
    "d6": "private supplier (stock levels)",
}

WORKFLOW = {
    "S1": {"domain": "d2", "goal": "ICU load indicators, network A", "form": "dp"},
    "S2": {"domain": "d3", "goal": "ICU load indicators, network B", "form": "dp"},
    "S3": {"domain": "d4", "goal": "test positivity trend", "form": "dp"},
    "S4": {"domain": "d5", "goal": "cross-border importation estimate", "form": "dp"},
    "S5": {"domain": "d1", "goal": "regional forecast", "inputs": ["S1", "S2", "S3", "S4"]},
    "S6": {"domain": "d6", "goal": "supplier availability bands", "form": "thresholded"},
    "S7": {"domain": "d1", "goal": "transfer and supply plan", "inputs": ["S5", "S6"]},
}


def read_processed(name: str, **kw) -> pd.DataFrame:
    """Reads data/processed/<name>.csv.gz, or <name>.csv when a platform (e.g. Kaggle)
    has decompressed the archive."""
    for ext in (".csv.gz", ".csv"):
        p = os.path.join(DATA, name + ext)
        if os.path.exists(p):
            return pd.read_csv(p, **kw)
    raise FileNotFoundError(f"{name}.csv(.gz) not found in {DATA}")


def load_tables() -> Dict[str, Dict[str, pd.DataFrame]]:
    st = read_processed("eicu_stays")
    tests = read_processed("synthea_covid_tests", parse_dates=["date"])
    trips = read_processed("mobility_trips", parse_dates=["date"])
    stock = read_processed("supplier_stock", parse_dates=["date"])
    return {
        "d2": {"stays": st[st["domain"] == "d2"].reset_index(drop=True)},
        "d3": {"stays": st[st["domain"] == "d3"].reset_index(drop=True)},
        "d4": {"tests": tests},
        "d5": {"trips": trips},
        "d6": {"stock": stock},
    }


def federation(cap: float = 10.0) -> Federation:
    locs = {f"L_{d}": Location(f"L_{d}", "domain", frozenset({d}), "B" if d in ("d3", "d4", "d5") else "A")
            for d in DOMAINS}
    locs["E_AB"] = Location("E_AB", "enclave", frozenset({"d2", "d3"}), "A")
    locs["P0"] = Location("P0", "provider", frozenset(), "C")
    locs["P1"] = Location("P1", "provider", frozenset(), "A")
    envs = {}
    for d in DOMAINS:
        home = f"L_{d}"
        if d == "d1":
            res = {F.RAW: {home}, F.THRESH: {home}, F.DP: {home, "P1"}, F.PUBLIC: set(locs)}
        elif d in ("d2", "d3"):
            res = {F.RAW: {home}, F.THRESH: {home, "E_AB"}, F.DP: {home, "E_AB", "L_d1", "L_d2", "L_d3"},
                   F.PUBLIC: set(locs)}
        elif d == "d4":
            res = {F.RAW: {home}, F.THRESH: {home}, F.DP: {home, "L_d1"}, F.PUBLIC: set(locs)}
        elif d == "d5":
            res = {F.RAW: {home}, F.THRESH: {home}, F.DP: {home, "L_d1"}, F.PUBLIC: set(locs)}
        else:
            res = {F.RAW: {home}, F.THRESH: {home, "L_d1"}, F.DP: {home, "L_d1", "P1"}, F.PUBLIC: set(locs)}
        envs[d] = Envelope(d, res, obligations={F.DP: {"no-transfer-to-other-requester"}}, cap=cap)
    return Federation(list(DOMAINS), locs, envs, {"epidemiologist": "d1"})


def export_benchmark(path: str) -> None:
    fed = federation()
    spec = {
        "name": "DSAS-AgenticWorkflow (base family: cross-border outbreak)",
        "domains": DOMAINS,
        "locations": {n: {"kind": l.kind, "owners": sorted(l.owners), "jurisdiction": l.jurisdiction}
                      for n, l in fed.locations.items()},
        "envelopes": {d: {F.NAME[f]: sorted(v) for f, v in e.residency.items()} for d, e in fed.envelopes.items()},
        "workflow": WORKFLOW,
        "requester": {"epidemiologist": "d1"},
    }
    json.dump(spec, open(path, "w"), indent=2)
