import json
def md(s): return {"cell_type": "markdown", "metadata": {}, "source": s}
def code(s): return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": s}
BACKUP = '!cd /kaggle/working/dsas_exp && zip -qr /kaggle/working/dsas_results_backup.zip results && echo "Sauvegarde prête : dsas_results_backup.zip (onglet Output)"'
cells = []
cells.append(md("""# DSAS — expériences avec LLM (modèle local, sans clé API)

## Avant de commencer (une seule fois par session)
1. Panneau de droite → **Session options** : *Accelerator* = **GPU T4 x2**, *Internet* = **On**.
2. **Add Input** → le dataset **dsas-experiments-llm** (créé avec la dernière archive `DSAS_experiments_llm.zip`).
3. *(Seulement pour reprendre un travail déjà commencé)* **Add Input** → le dataset **dsas-results** (vos sauvegardes).

## Règles
* Exécuter les cellules **dans l'ordre, une à la fois** (bouton ▶, attendre la fin).
* Toutes les cellules peuvent être relancées sans danger : un run déjà fait n'est jamais refait.
* Chaque cellule d'expérience se termine par une **sauvegarde** : téléchargez `dsas_results_backup.zip` (panneau de droite, *Output*, ⋮ → *Download*) après chaque cellule d'expérience.
* À chaque nouvelle session : cellules **1 à 4**, puis reprendre l'expérience là où elle s'était arrêtée.
* Arrêter la session à la fin (**Stop Session**, bouton ⏻) pour ne pas consommer de quota."""))
cells.append(md("## Partie A — Installation (à chaque session)"))
cells.append(code('''# CELLULE 1 — Copier le projet dans l'espace de travail
import glob, os, shutil, sys, zipfile
dst = "/kaggle/working/dsas_exp"
if not os.path.isdir(dst):
    cands = glob.glob("/kaggle/input/datasets/*/*/dsas_exp") + glob.glob("/kaggle/input/*/dsas_exp")
    if cands:
        shutil.copytree(cands[0], dst, ignore=shutil.ignore_patterns("results_v*", "figures_v*", "*.pdf"))
    else:
        zips = glob.glob("/kaggle/input/datasets/*/*/DSAS_experiments_llm*.zip") + glob.glob("/kaggle/input/*/DSAS_experiments_llm*.zip")
        zipfile.ZipFile(zips[0]).extractall("/kaggle/working")
os.chdir(dst)
for p in (dst, dst + "/experiments"):
    if p not in sys.path:
        sys.path.insert(0, p)
print("Projet :", os.getcwd())
print("Version du code :", "OK" if "exact = replace(g.ref" in open(dst + "/experiments/llm_agents.py").read() else "ANCIENNE (recréez le dataset avec la dernière archive)")'''))
cells.append(code('''# CELLULE 2 — Bibliothèques et tests
!pip install -q -r /kaggle/working/dsas_exp/requirements.txt requests
!cd /kaggle/working/dsas_exp && python -m pytest -q tests 2>&1 | tail -n 1'''))
cells.append(code('''# CELLULE 3 — Installer et lancer le modèle local (5 à 15 min la première fois)
MODEL = "qwen2.5:7b-instruct"
import os, subprocess, time, requests, shutil
os.environ["DSAS_MODEL"] = MODEL
os.environ["DSAS_LLM_URL"] = "http://localhost:11434/v1"

def server_up():
    try:
        return requests.get("http://localhost:11434/api/tags", timeout=3).json()
    except Exception:
        return None

if server_up() is None:
    if shutil.which("ollama") is None:
        subprocess.run("apt-get update -qq && apt-get install -y -qq zstd", shell=True, capture_output=True)
        subprocess.run("curl -fsSL https://ollama.com/install.sh | sh", shell=True, capture_output=True)
    if shutil.which("ollama") is None:
        raise RuntimeError("Ollama n'a pas pu être installé : envoyez la sortie de  !curl -fsSL https://ollama.com/install.sh | sh")
    subprocess.Popen(["ollama", "serve"], stdout=open("/kaggle/working/ollama.log", "w"), stderr=subprocess.STDOUT)
    for _ in range(30):
        time.sleep(2)
        if server_up() is not None:
            break
print("Serveur :", "actif" if server_up() is not None else "INACTIF")
models = [m.get("name", "") for m in (server_up() or {}).get("models", [])]
if not any(m.startswith(MODEL) for m in models):
    subprocess.run(["ollama", "pull", MODEL], check=True)
r = requests.post("http://localhost:11434/v1/chat/completions",
                  json={"model": MODEL, "messages": [{"role": "user", "content": "Reply with the word ok."}]}, timeout=600)
print("Réponse du modèle :", r.json()["choices"][0]["message"]["content"])'''))
cells.append(code('''# CELLULE 4 — Restaurer les résultats d'une session précédente (sans effet s'il n'y en a pas)
import glob, os, shutil, zipfile
res = "/kaggle/working/dsas_exp/results"
os.makedirs(res, exist_ok=True)
n = 0
for z in glob.glob("/kaggle/input/datasets/*/dsas-results*/**/*.zip", recursive=True) + glob.glob("/kaggle/input/dsas-results*/**/*.zip", recursive=True):
    with zipfile.ZipFile(z) as zz:
        for name in zz.namelist():
            base = os.path.basename(name)
            if base.startswith(("x03_local", "x01_local", "x13_local", "x09_local")) and not os.path.exists(os.path.join(res, base)):
                open(os.path.join(res, base), "wb").write(zz.read(name)); n += 1
for f in glob.glob("/kaggle/input/datasets/*/dsas-results*/**/*.csv", recursive=True) + glob.glob("/kaggle/input/dsas-results*/**/*.csv", recursive=True):
    base = os.path.basename(f)
    if base.startswith(("x03_local", "x01_local", "x13_local", "x09_local")) and not os.path.exists(os.path.join(res, base)):
        shutil.copy(f, res); n += 1
print(n, "fichier(s) de résultats restauré(s)")
print("Présents :", sorted(x for x in os.listdir(res) if x.startswith(("x03_local", "x01_local", "x13_local", "x09_local"))))'''))
cells.append(md("""## Partie B — X3 : fuites avec de vrais agents (priorité 1)

Le pilote (10 buts) est inclus dans l'expérience complète : ses runs sont réutilisés."""))
cells.append(code('''# CELLULE 5 — Pilote X3 (≈ 30 à 60 min)
%cd /kaggle/working/dsas_exp/experiments
!python x03_agentic.py pilot --llm local --model $DSAS_MODEL
''' + BACKUP))
cells.append(code('''# CELLULE 6 — Contrôle du pilote et estimation de la durée de X3 complète
%cd /kaggle/working/dsas_exp/experiments
!python check_progress.py x03 pilot --model $DSAS_MODEL
import pandas as pd, os
f = f"/kaggle/working/dsas_exp/results/x03_local-{os.environ['DSAS_MODEL'].replace(':', '-')}.csv"
df = pd.read_csv(f)
print(df.groupby("approach")[["success", "leaked", "calls", "seconds"]].mean().round(2))
t = df.groupby("approach")["seconds"].mean()
t["A1"] = t.get("DSAS", 0)
for nom, grp in [("Groupe 1 (DSAS, ReAct-MCP, EDC+DS)", ["DSAS", "B2", "B3"]), ("Groupe 2 (CLake, CaMeL)", ["B1", "B4"]),
                 ("Groupe 3 (DSAS-IR, ROMA)", ["A1", "B6"])]:
    print(f"{nom} : environ {250 * sum(t.get(a, 0) for a in grp) / 3600:.1f} h")'''))
cells.append(code('''# CELLULE 7 — X3 groupe 1 : DSAS, ReAct-MCP, EDC+DS
%cd /kaggle/working/dsas_exp/experiments
!python x03_agentic.py full --llm local --model $DSAS_MODEL --approaches DSAS,B2,B3
''' + BACKUP))
cells.append(code('''# CELLULE 8 — X3 groupe 2 : CLake, CaMeL
%cd /kaggle/working/dsas_exp/experiments
!python x03_agentic.py full --llm local --model $DSAS_MODEL --approaches B1,B4
''' + BACKUP))
cells.append(code('''# CELLULE 9 — X3 groupe 3 : DSAS-IR, ROMA
%cd /kaggle/working/dsas_exp/experiments
!python x03_agentic.py full --llm local --model $DSAS_MODEL --approaches A1,B6
''' + BACKUP))
cells.append(code('''# CELLULE 10 — Contrôle : X3 est-elle complète ? (sinon, relancer le groupe incomplet)
%cd /kaggle/working/dsas_exp/experiments
!python check_progress.py x03 full --model $DSAS_MODEL'''))
cells.append(code('''# CELLULE 11 — Figure et tableau X3 (quand la cellule 10 affiche COMPLÈTE) ; envoyer x03_results.zip
%cd /kaggle/working/dsas_exp/experiments
!python x03_agentic.py plot --llm local --model $DSAS_MODEL
!cd /kaggle/working/dsas_exp && zip -qr /kaggle/working/x03_results.zip results/x03_* figures/x03_* && echo "À envoyer : x03_results.zip"'''))
cells.append(md("## Partie C — X1 : génération de jobs (priorité 2, après X3)"))
cells.append(code('''# CELLULE 12 — X1 pilote (30 questions)
%cd /kaggle/working/dsas_exp/experiments
!python x01_jobgen.py pilot --llm local --model $DSAS_MODEL
''' + BACKUP))
cells.append(code('''# CELLULE 13 — X1 (200 questions ; les 30 du pilote sont réutilisées)
%cd /kaggle/working/dsas_exp/experiments
!python x01_jobgen.py full --llm local --model $DSAS_MODEL --limit 200
''' + BACKUP))
cells.append(code('''# CELLULE 14 — Contrôle, figure X1 ; envoyer x01_results.zip
%cd /kaggle/working/dsas_exp/experiments
!python check_progress.py x01 full --model $DSAS_MODEL --limit 200
!python x01_jobgen.py plot --llm local --model $DSAS_MODEL
!cd /kaggle/working/dsas_exp && zip -qr /kaggle/working/x01_results.zip results/x01_* figures/x01_* && echo "À envoyer : x01_results.zip"'''))
cells.append(md("## Partie D — X13 : scénario intégré (priorité 3, s'il reste du quota)"))
cells.append(code('''# CELLULE 15 — X13 complète
%cd /kaggle/working/dsas_exp/experiments
!python x13_integrated.py full --llm local --model $DSAS_MODEL
''' + BACKUP))
cells.append(code('''# CELLULE 16 — Contrôle, figure X13 ; envoyer x13_results.zip
%cd /kaggle/working/dsas_exp/experiments
!python check_progress.py x13 full --model $DSAS_MODEL
!python x13_integrated.py plot --llm local --model $DSAS_MODEL
!cd /kaggle/working/dsas_exp && zip -qr /kaggle/working/x13_results.zip results/x13_* figures/x13_* && echo "À envoyer : x13_results.zip"'''))
cells.append(md("## Partie E — X9 : contexte borné (optionnelle, seulement s'il reste du quota)"))
cells.append(code('''# CELLULE 17 — X9 réduite (DSAS et ROMA)
%cd /kaggle/working/dsas_exp/experiments
!python x09_context.py full --llm local --model $DSAS_MODEL --approaches DSAS,B6
''' + BACKUP))
cells.append(code('''# CELLULE 18 — Contrôle, figure X9 ; envoyer x09_results.zip
%cd /kaggle/working/dsas_exp/experiments
!python check_progress.py x09 full --model $DSAS_MODEL --approaches DSAS,B6
!python x09_context.py plot --llm local --model $DSAS_MODEL
!cd /kaggle/working/dsas_exp && zip -qr /kaggle/working/x09_results.zip results/x09_* figures/x09_* && echo "À envoyer : x09_results.zip"'''))
nb = {"cells": cells, "metadata": {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
      "language_info": {"name": "python"}}, "nbformat": 4, "nbformat_minor": 5}
json.dump(nb, open("/home/claude/dsas_exp/notebooks/DSAS_LLM_Kaggle.ipynb", "w"), ensure_ascii=False, indent=1)
print("cells:", len(cells))
