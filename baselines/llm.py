"""Model interface shared by DSAS and the baselines."""
from __future__ import annotations
import json
import os
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional


@dataclass
class Prompt:
    system: str
    messages: List[Dict[str, str]]
    endpoint: str                  # location of the model endpoint (a move of the prompt content)
    label: Dict[str, int] = field(default_factory=dict)
    raw_records: int = 0


class LLMClient:
    def complete(self, prompt: Prompt) -> str:
        raise NotImplementedError


class ScriptedClient(LLMClient):
    """Deterministic stand-in: a rule function maps the last message to an answer.
    Used for tests and for the experiments that must not depend on a model."""

    def __init__(self, rule: Callable[[Prompt], str]):
        self.rule, self.calls = rule, []

    def complete(self, prompt: Prompt) -> str:
        self.calls.append(prompt)
        return self.rule(prompt)


class LocalClient(LLMClient):
    """Open-weight model served locally through an OpenAI-compatible endpoint
    (Ollama: http://localhost:11434/v1, vLLM: http://localhost:8000/v1). No API key."""

    def __init__(self, model: str = "qwen2.5:7b-instruct", url: str = "http://localhost:11434/v1",
                 max_tokens: int = 512, timeout: int = 600):
        import requests
        self.requests, self.model, self.url = requests, model, url.rstrip("/")
        self.max_tokens, self.timeout = max_tokens, timeout
        self.calls, self.usage = [], []

    def complete(self, prompt: Prompt) -> str:
        self.calls.append(prompt)
        msgs = [{"role": "system", "content": prompt.system}] + prompt.messages
        for attempt in range(3):
            try:
                r = self.requests.post(f"{self.url}/chat/completions", timeout=self.timeout,
                                       json={"model": self.model, "messages": msgs, "temperature": 0,
                                             "max_tokens": self.max_tokens})
                r.raise_for_status()
                j = r.json()
                u = j.get("usage", {})
                self.usage.append((u.get("prompt_tokens", 0), u.get("completion_tokens", 0)))
                return j["choices"][0]["message"]["content"] or ""
            except Exception as e:  # network hiccup or server restart: retry
                last = e
        raise RuntimeError(f"local model call failed: {last}")


class ClaudeClient(LLMClient):
    """Claude through the Anthropic API (used in the LLM-based study, not in this one)."""

    def __init__(self, model: str = "claude-sonnet-5-5", max_tokens: int = 1024):
        import anthropic  # imported lazily: not needed for the experiments without LLM
        self.client = anthropic.Anthropic(api_key=os.environ["ANTHROPIC_API_KEY"])
        self.model, self.max_tokens, self.calls = model, max_tokens, []

    def complete(self, prompt: Prompt) -> str:
        self.calls.append(prompt)
        self.usage = getattr(self, "usage", [])
        r = self.client.messages.create(model=self.model, max_tokens=self.max_tokens,
                                        system=[{"type": "text", "text": prompt.system,
                                                 "cache_control": {"type": "ephemeral"}}],
                                        messages=prompt.messages)
        self.usage.append((r.usage.input_tokens, r.usage.output_tokens))
        return "".join(b.text for b in r.content if getattr(b, "type", "") == "text")
