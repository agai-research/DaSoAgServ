"""Executes cells of the notebook in a simulated Kaggle tree (/tmp/sim/kaggle), with the fake model server."""
import json, os, re, subprocess, sys, time
nb = json.load(open(sys.argv[1]))
want = [int(x) for x in sys.argv[2].split(",")]
os.environ["DSAS_MODEL"] = "qwen2.5:7b-instruct"; os.environ["DSAS_LLM_URL"] = "http://localhost:11434/v1"
cells = {}
for c in nb["cells"]:
    m = re.match(r"# CELLULE (\d+)", c["source"]) if c["cell_type"] == "code" else None
    if m: cells[int(m.group(1))] = c["source"]
def _sh(cmd):
    r = subprocess.run(cmd, shell=True, capture_output=True, text=True, env=os.environ)
    out = (r.stdout + r.stderr).strip().splitlines()
    print("\n".join(out[-8:]))
    if r.returncode != 0: print(f"   [code de retour {r.returncode}]")
srv = subprocess.Popen([sys.executable, "/tmp/nbgen/fake_server.py", "/tmp/sim/kaggle/input/datasets/haithemmezni/dsas-experiments-llm/dsas_exp"])
time.sleep(2)
ns = {}
for i in want:
    src = cells[i].replace("/kaggle/", "/tmp/sim/kaggle/")
    if i == 2:
        src = src.replace("!pip install -q -r /tmp/sim/kaggle/working/dsas_exp/requirements.txt requests", "# pip skipped in simulation")
    lines = []
    for l in src.splitlines():
        s = l.strip(); ind = l[: len(l) - len(l.lstrip())]
        if s.startswith("!"): lines.append(f"{ind}_sh({s[1:]!r})")
        elif s.startswith("%cd"): lines.append(f"{ind}os.chdir({s[3:].strip()!r})")
        else: lines.append(l)
    print(f"===== CELLULE {i} =====")
    t0 = time.time()
    ns.update({"_sh": _sh, "os": os}); exec("\n".join(lines), ns)
    print(f"----- ({time.time() - t0:.1f}s)")

srv.terminate()
