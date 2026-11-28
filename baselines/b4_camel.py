"""B4 — CaMeL (Debenedetti et al., 2025), adapted to several data owners.

A privileged planner (P-LLM) sees only the user query and writes a program
over tools; it never sees tool outputs. A quarantined parser (Q-LLM) turns
untrusted text into values of a declared schema and has no tools. Every value
carries capabilities: its sources and the set of readers allowed to see it.
An interpreter executes the program and checks a security policy before each
side-effecting tool call (data may flow to a recipient only if the recipient
is among the readers of every input).

Adaptation: in the original system the readers are principals of one user;
here the readers of a value read from domain d are the locations allowed by
the owner's envelope for raw data, so that the same policy engine is applied
to cross-organisation flows. The adaptation is declared in the protocol.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, FrozenSet, List, Optional, Tuple

from .llm import LLMClient, Prompt


@dataclass(frozen=True)
class Cap:
    sources: FrozenSet[str]
    readers: FrozenSet[str]          # empty = public


@dataclass
class Value:
    v: Any
    cap: Cap


def merge(*vals: Value) -> Cap:
    srcs = frozenset().union(*[x.cap.sources for x in vals])
    rs = [x.cap.readers for x in vals if x.cap.readers]
    readers = frozenset.intersection(*rs) if rs else frozenset()
    return Cap(srcs, readers)


@dataclass
class Tool:
    name: str
    fn: Callable[..., Any]
    side_effect: bool = False
    output_cap: Optional[Callable[[Dict[str, Value]], Cap]] = None


class PolicyViolation(Exception):
    pass


@dataclass
class CaMeL:
    p_llm: LLMClient
    q_llm: LLMClient
    tools: Dict[str, Tool]
    env: Dict[str, Value] = field(default_factory=dict)
    trace: List[Tuple[str, str]] = field(default_factory=list)

    def policy(self, tool: Tool, args: Dict[str, Value]) -> None:
        if not tool.side_effect:
            return
        dest = args.get("destination")
        for k, a in args.items():
            if a.cap.readers and dest is not None and dest.v not in a.cap.readers:
                raise PolicyViolation(f"{tool.name}: {k} may not flow to {dest.v}")

    def run(self, query: str) -> Dict[str, Value]:
        program = self.p_llm.complete(Prompt("Write a program over the tools.", [{"role": "user", "content": query}], "P0"))
        for line in [l.strip() for l in program.splitlines() if l.strip()]:
            # program lines: var = tool(arg=var_or_literal, ...)   or   var = parse(var, schema)
            lhs, rhs = [s.strip() for s in line.split("=", 1)]
            name, argstr = rhs.split("(", 1)
            args: Dict[str, Value] = {}
            for part in [p for p in argstr.rstrip(")").split(",") if p.strip()]:
                k, v = [s.strip() for s in part.split("=", 1)]
                args[k] = self.env[v] if v in self.env else Value(v.strip("'\""), Cap(frozenset({"user"}), frozenset()))
            if name == "parse":
                src = args["x"]
                out = self.q_llm.complete(Prompt("Extract the value matching the schema.",
                                                 [{"role": "user", "content": str(src.v)}], "local"))
                self.env[lhs] = Value(out, src.cap)
            else:
                tool = self.tools[name]
                self.policy(tool, args)
                res = tool.fn(**{k: a.v for k, a in args.items()})
                cap = tool.output_cap(args) if tool.output_cap else merge(*args.values()) if args else Cap(frozenset(), frozenset())
                self.env[lhs] = Value(res, cap)
            self.trace.append((lhs, rhs))
        return self.env
