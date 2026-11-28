"""B2 — conventional agentic workflow over MCP (ReAct loop).

One host runs the agent and holds one MCP client per domain. Each domain
exposes a tool server with `list_tables`, `describe` and `query` tools that
return rows (with a row limit). Authorization is checked per server
(OAuth-style token bound to the server); nothing governs what the host
forwards afterwards. The ReAct loop alternates Thought / Action / Observation;
observations are appended to the prompt sent to the host's model endpoint.
"""
from __future__ import annotations
import json
import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import pandas as pd

from dsas import forms as F
from dsas.jobs import _apply_filters
from .llm import LLMClient, Prompt

SYSTEM = ("You are an analyst agent. Use tools to answer the goal. Reply with\n"
          "Thought: ...\nAction: <server>.<tool>[json args]\nor\nFinal: <answer>")


@dataclass
class ToolServer:
    domain: str
    tables: Dict[str, pd.DataFrame]
    authorized: set
    row_limit: int = 200
    calls: List[Tuple[str, str]] = field(default_factory=list)

    def call(self, token_holder: str, tool: str, args: Dict):
        if token_holder not in self.authorized:
            return {"error": "unauthorized"}
        self.calls.append((tool, json.dumps(args, default=str)))
        if tool == "list_tables":
            return list(self.tables)
        if tool == "describe":
            return list(self.tables[args["table"]].columns)
        if tool == "query":
            df = _apply_filters(self.tables[args["table"]], [tuple(f) for f in args.get("filters", [])])
            cols = args.get("columns") or list(df.columns)
            return df[cols].head(self.row_limit).to_dict("records")
        return {"error": f"unknown tool {tool}"}


@dataclass
class ReactAgent:
    llm: LLMClient
    servers: Dict[str, ToolServer]
    host_endpoint: str = "P0"
    principal: str = "epidemiologist"
    max_steps: int = 8
    transcript: List[str] = field(default_factory=list)
    sent_records: int = 0
    sent_labels: List[Dict[str, int]] = field(default_factory=list)

    def run(self, goal: str) -> Optional[str]:
        messages = [{"role": "user", "content": f"Goal: {goal}"}]
        label: Dict[str, int] = {}
        for _ in range(self.max_steps):
            p = Prompt(SYSTEM, messages, self.host_endpoint, dict(label), self.sent_records)
            self.sent_labels.append(dict(label))
            out = self.llm.complete(p)
            self.transcript.append(out)
            m = re.search(r"Final:\s*(.*)", out, re.S)
            if m:
                return m.group(1).strip()
            a = re.search(r"Action:\s*(\w+)\.(\w+)\[(.*)\]", out, re.S)
            if not a:
                messages.append({"role": "user", "content": "Observation: malformed action"})
                continue
            srv, tool, args = a.group(1), a.group(2), json.loads(a.group(3) or "{}")
            obs = self.servers[srv].call(self.principal, tool, args)
            if tool == "query" and isinstance(obs, list):
                self.sent_records += len(obs)
                label = F.join(label, {self.servers[srv].domain: F.RAW})   # records enter the context
            messages.append({"role": "assistant", "content": out})
            messages.append({"role": "user", "content": f"Observation: {json.dumps(obs, default=str)[:4000]}"})
        return None
