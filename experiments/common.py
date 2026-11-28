"""Shared settings: paths, plotting style, colours of the compared approaches."""
from __future__ import annotations
import os
import sys

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT)
RES = os.environ.get("DSAS_RESULTS", os.path.join(ROOT, "results"))      # overridable (tests, Kaggle)
FIG = os.environ.get("DSAS_FIGURES", os.path.join(ROOT, "figures"))
os.makedirs(RES, exist_ok=True); os.makedirs(FIG, exist_ok=True)

COLORS = {
    "DSAS": "#1f4e9c", "B1": "#7f7f7f", "B2": "#e07b00", "B3": "#2e8b57", "B4": "#7b3fa0", "B6": "#8c564b",
    "A1": "#6baed6", "A2": "#c44e52", "A3": "#dd8452", "A4": "#9ecae1", "A5": "#bcbd22", "A6": "#17becf",
    "Greedy": "#d62728", "Tree DP": "#9467bd", "MILP": "#1f4e9c", "Brute force": "#555555",
}
MARKERS = {"DSAS": "o", "B1": "s", "B2": "^", "B3": "D", "B4": "v", "B6": "P", "A1": "<", "A2": "X",
           "A3": ">", "A4": "h", "A5": "*", "A6": "p", "Greedy": "x", "Tree DP": "d", "MILP": "o"}
# Nomenclature used in every figure and table (original identifiers kept in the code).
LABELS = {
    "DSAS": "DSAS", "DSAS (Uni)": "DSAS-U", "DSAS (Coop)": "DSAS-C",
    "A1": "DSAS−IR", "A2": "DSAS−JS", "A3": "DSAS−SC", "A4": "DSAS−BC", "A5": "DSAS−QA", "A6": "DSAS−AT",
    "B1": "CLake", "B2": "ReAct-MCP", "B3": "EDC+DS", "B4": "CaMeL", "B6": "ROMA",
    "Greedy": "Greedy-LA", "Tree DP": "TreeDP", "MILP": "DSAS (exact)",
}
# line styles: full model solid, ablations dashed, baselines dotted (readable in grey levels)
LS = {k: ("-" if k in ("DSAS", "DSAS (Uni)", "DSAS (Coop)", "MILP") else "--" if k.startswith("A") or k in ("Tree DP", "Greedy") else ":")
      for k in LABELS}
NOMENCLATURE = [
    ("DSAS", "DSAS", "Data-sovereign agentic services (full model)", "labels, envelopes, gates with filters, job-selection condition, sovereign composition, inference residency"),
    ("DSAS (Uni)", "DSAS-U", "DSAS, unilateral enforcement", "flow rule enforced only at the data owner's locations (assumption Uni_d)"),
    ("DSAS (Coop)", "DSAS-C", "DSAS, cooperative enforcement", "flow rule enforced at every location (assumption Coop)"),
    ("A1", "DSAS−IR", "DSAS without inference residency", "prompts may go to any model endpoint (cheapest)"),
    ("A2", "DSAS−JS", "DSAS without job-selection condition", "the planner reads raw records to choose its jobs"),
    ("A3", "DSAS−SC", "DSAS without sovereign composition", "QoS-only binding; sovereignty checked after planning"),
    ("A5", "DSAS−QA", "DSAS without QoD admission", "no data-quality threshold at admission"),
    ("B1", "CLake", "Centralised data lake", "all tables copied to the requester; exact answers"),
    ("B2", "ReAct-MCP", "ReAct agent over MCP-style tool servers", "per-server authorization; tool results (rows) enter the host model's context"),
    ("B3", "EDC+DS", "EDC connectors (ODRL) + DataSHIELD", "contract per transfer; exact aggregates behind disclosure filters; no accounting"),
    ("B4", "CaMeL", "CaMeL (capabilities, P-LLM/Q-LLM)", "policy check before side-effecting calls (used in the LLM study)"),
    ("B6", "ROMA", "ROMA recursive meta-agent", "atomizer / planner / executor / aggregator (used in the LLM study)"),
    ("Greedy", "Greedy-LA", "Greedy binding with local admission", "binds node by node; no look-ahead"),
    ("Tree DP", "TreeDP", "Dynamic program of Prop. 3(iii)", "exact for in-trees without resource constraints"),
]


def style():
    plt.rcParams.update({
        "font.family": "DejaVu Sans", "font.size": 9, "axes.titlesize": 9.5, "axes.labelsize": 9,
        "legend.fontsize": 7.5, "xtick.labelsize": 8, "ytick.labelsize": 8, "axes.grid": True,
        "grid.alpha": 0.3, "grid.linestyle": "--", "axes.spines.top": False, "axes.spines.right": False,
        "figure.dpi": 150, "savefig.bbox": "tight", "lines.linewidth": 1.6, "lines.markersize": 5,
        "axes.titleweight": "bold", "legend.frameon": False,
    })


def panel(ax, letter, title):
    ax.set_title(f"({letter}) {title}", loc="left")


def save(fig, name):
    fig.savefig(os.path.join(FIG, f"{name}.pdf"))
    fig.savefig(os.path.join(FIG, f"{name}.png"), dpi=170)
    plt.close(fig)


def ci(x, q=0.95):
    x = np.asarray(x, dtype=float)
    x = x[~np.isnan(x)]
    if len(x) < 2:
        return (np.nan, np.nan)
    rng = np.random.default_rng(0)
    bs = [np.mean(rng.choice(x, len(x))) for _ in range(500)]
    return float(np.quantile(bs, (1 - q) / 2)), float(np.quantile(bs, 1 - (1 - q) / 2))
