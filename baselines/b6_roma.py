"""B6 — ROMA (Recursive Open Meta-Agent), as a context-control baseline.

A goal is handled by a recursive node: the Atomizer decides whether the task
is atomic; if not, the Planner splits it into subtasks; atomic tasks go to an
Executor (with tools); the Aggregator merges the children's results. Contexts
stay bounded because each node only sees its task and its children's results.
ROMA has no notion of data ownership: tools return data into the executor's
context at whatever endpoint the node runs.
"""
from __future__ import annotations
import json
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional

from dsas import forms as F
from .llm import LLMClient, Prompt


@dataclass
class Node:
    task: str
    depth: int
    children: List["Node"] = field(default_factory=list)
    result: Optional[str] = None
    label: Dict[str, int] = field(default_factory=dict)


@dataclass
class ROMA:
    llm: LLMClient
    tools: Dict[str, Callable[[str], tuple]]      # tool(task) -> (text result, label)
    endpoint: str = "P0"
    max_depth: int = 3
    calls: int = 0
    peak_context: int = 0
    prompts: List[Prompt] = field(default_factory=list)

    def _ask(self, system: str, content: str, label: Dict[str, int]) -> str:
        p = Prompt(system, [{"role": "user", "content": content}], self.endpoint, dict(label))
        self.calls += 1
        self.peak_context = max(self.peak_context, len(content) // 4)
        self.prompts.append(p)
        return self.llm.complete(p)

    def solve(self, task: str, depth: int = 0) -> Node:
        node = Node(task, depth)
        atomic = depth >= self.max_depth or self._ask("Atomizer: answer ATOMIC or PLAN.", task, {}).strip().upper().startswith("ATOMIC")
        if atomic:
            tool = self._ask("Executor: choose a tool among " + ",".join(self.tools), task, {}).strip()
            text, lab = self.tools.get(tool, lambda t: ("no tool", {}))(task)
            node.label = dict(lab)
            node.result = self._ask("Executor: answer from the tool result.", f"{task}\n{text}", node.label)
            return node
        plan = json.loads(self._ask("Planner: return a JSON list of subtasks.", task, {}))
        for sub in plan:
            node.children.append(self.solve(sub, depth + 1))
        node.label = F.join(*[c.label for c in node.children])
        merged = "\n".join(f"- {c.task}: {c.result}" for c in node.children)
        node.result = self._ask("Aggregator: merge the results.", f"{task}\n{merged}", node.label)
        return node
