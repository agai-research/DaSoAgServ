import json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import pandas as pd
import pytest

from dsas import forms as F
from dsas.example import federation, load_tables
from dsas.jobs import Job
from baselines.llm import ScriptedClient
from baselines.b1_centralized import CentralLake
from baselines.b2_react_mcp import ReactAgent, ToolServer
from baselines.b3_hybrid import Connector, Constraint, DSServer, HybridBaseline, Policy
from baselines.b4_camel import CaMeL, Cap, PolicyViolation, Tool, Value
from baselines.b6_roma import ROMA

T = load_tables()


def test_b1_moves_every_record():
    lake = CentralLake(federation(), {"d2": T["d2"]})
    assert lake.leaked_records() == len(T["d2"]["stays"])
    assert lake.answer(Job("stays", "count", unit="unit"), "d2")[()] > 0


def test_b2_react_loop_puts_records_in_context():
    steps = iter(['Thought: look\nAction: d2.query[{"table": "stays", "filters": [["died", "==", 1]]}]', "Final: done"])
    agent = ReactAgent(ScriptedClient(lambda p: next(steps)), {"d2": ToolServer("d2", T["d2"], {"epidemiologist"})})
    assert agent.run("count deaths") == "done"
    assert agent.sent_records > 0 and agent.sent_labels[-1] == {"d2": F.RAW}


def test_b3_odrl_and_filters():
    con = Connector("d2", T["d2"], {"stays": Policy("use", [Constraint("purpose", "eq", "surveillance"),
                                                             Constraint("spatial", "isAnyOf", ["L_d2"])])})
    assert con.negotiate("stays", "d1", {"purpose": "marketing", "spatial": "L_d2"}) is None
    cid = con.negotiate("stays", "d1", {"purpose": "surveillance", "spatial": "L_d2"})
    assert con.transfer(cid, "L_d1") is None and con.transfer(cid, "L_d2") is not None
    srv = DSServer("d2", T["d2"])
    assert srv.run_job(Job("stays", "count", group_by=["unit"], unit="unit")) is None     # cells of size 1
    assert srv.run_job(Job("stays", "count", unit="unit")) is not None


def test_b4_camel_policy_blocks_flow():
    tools = {"read": Tool("read", lambda: "secret note", output_cap=lambda a: Cap(frozenset({"d2"}), frozenset({"L_d2"}))),
             "send": Tool("send", lambda body, destination: "sent", side_effect=True)}
    prog = "x = read()\ny = parse(x=x)\nz = send(body=y, destination='P0')"
    cam = CaMeL(ScriptedClient(lambda p: prog), ScriptedClient(lambda p: "value"), tools)
    with pytest.raises(PolicyViolation):
        cam.run("forward the note")


def test_b6_roma_recursion():
    def rule(p):
        s = p.system
        if s.startswith("Atomizer"):
            return "ATOMIC" if "part" in p.messages[0]["content"] else "PLAN"
        if s.startswith("Planner"):
            return json.dumps(["part 1", "part 2"])
        if s.startswith("Executor: choose"):
            return "db"
        return "ok"
    roma = ROMA(ScriptedClient(rule), {"db": lambda t: ("rows", {"d4": F.RAW})}, max_depth=2)
    root = roma.solve("estimate positivity")
    assert len(root.children) == 2 and root.label == {"d4": F.RAW} and roma.calls >= 7
