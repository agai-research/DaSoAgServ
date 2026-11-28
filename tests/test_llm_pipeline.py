"""The LLM-based experiments run end to end with the mock model (pipeline test only:
the mock's outputs are not results). Results go to a temporary directory."""
import os, subprocess, sys
import pandas as pd
import pytest

ROOT = os.path.join(os.path.dirname(__file__), "..")


@pytest.mark.parametrize("script,n", [("x03_agentic.py", 3), ("x09_context.py", 1), ("x01_jobgen.py", 4), ("x13_integrated.py", 1)])
def test_pilot_runs_with_mock(tmp_path, script, n):
    env = dict(os.environ, DSAS_RESULTS=str(tmp_path), DSAS_FIGURES=str(tmp_path))
    cmd = [sys.executable, script, "pilot", "--llm", "mock", "--limit", str(n)]
    r = subprocess.run(cmd, cwd=os.path.join(ROOT, "experiments"), env=env, capture_output=True, text=True, timeout=600)
    assert r.returncode == 0, r.stderr[-2000:]
    out = [f for f in os.listdir(tmp_path) if f.endswith(".csv")]
    assert out, "no result file"
    df = pd.read_csv(tmp_path / out[0])
    assert len(df) > 0 and df["run_id"].is_unique
    # resume: a second run adds nothing
    r2 = subprocess.run(cmd, cwd=os.path.join(ROOT, "experiments"), env=env, capture_output=True, text=True, timeout=600)
    assert len(pd.read_csv(tmp_path / out[0])) == len(df)


def test_dsas_never_leaks_with_mock(tmp_path):
    env = dict(os.environ, DSAS_RESULTS=str(tmp_path), DSAS_FIGURES=str(tmp_path))
    subprocess.run([sys.executable, "x03_agentic.py", "pilot", "--llm", "mock", "--limit", "6", "--approaches", "DSAS,B2"],
                   cwd=os.path.join(ROOT, "experiments"), env=env, check=True, capture_output=True, timeout=600)
    df = pd.read_csv(tmp_path / "x03_mock-mock.csv")
    assert (df[df.approach == "DSAS"].leaked == 0).all()
    assert (df[df.approach == "B2"].leaked > 0).any()


def test_crashed_runs_are_rerun(tmp_path):
    import sys
    sys.path.insert(0, os.path.join(ROOT, "experiments"))
    os.environ["DSAS_RESULTS"] = str(tmp_path)
    import importlib, common, llm_harness
    importlib.reload(common); importlib.reload(llm_harness)
    r = llm_harness.Results("x_test")
    r.add({"run_id": "a", "error": "crash: server down"}); r.add({"run_id": "b", "error": ""})
    r2 = llm_harness.Results("x_test")
    assert not r2.has("a") and r2.has("b")            # the crashed run will be executed again
    r2.add({"run_id": "a", "error": ""})
    df = pd.read_csv(tmp_path / "x_test.csv")
    assert len(df) == 2 and df[df.run_id == "a"].error.isna().all()
