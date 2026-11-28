"""Baselines B1–B4, B6 of the experimental protocol (B5 FIDES was dropped).

Each baseline is implemented against the same federation and data as DSAS.
Model calls go through `llm.LLMClient`; the experiments of this study that do
not need a model use the deterministic `ScriptedClient`, and the LLM-based
study will plug `ClaudeClient` without changing the baselines.
"""
