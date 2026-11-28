#!/usr/bin/env bash
# Runs the tests, every experiment without LLM, the figures and the report.
set -e
cd "$(dirname "$0")"
python3 -m pytest -q tests
cd experiments
python3 x02_confinement.py domains; python3 x02_confinement.py alpha; python3 x02_confinement.py length; python3 x02_confinement.py attacks; python3 x02_confinement.py plot
for p in error forecast audit budget b3 plot; do python3 x05_privacy.py $p; done
python3 x07_binding.py size 0; for c in 0 1 2; do python3 x07_binding.py restrict $c; done; python3 x07_binding.py plot
python3 ../data/audit_data.py
python3 x08_composition.py incr; python3 x08_composition.py domains
for t in chain tree dag; do python3 x08_composition.py size $t; done
python3 x08_composition.py restrict tree; for c in 0 1 2; do python3 x08_composition.py restrict dag $c; done
python3 x08_composition.py 3col low; python3 x08_composition.py 3col high; python3 x08_composition.py plot
for p in classify errors robust plot; do python3 x15_answerability.py $p; done
for p in audit utility reconstruction plot; do python3 x16_jobselection.py $p; done
for p in restrict domains size providers plot; do python3 x17_residency.py $p; done
cd ../report && python3 make_tables.py && python3 check_claims.py && python3 make_report.py && pdflatex -interaction=nonstopmode dsas_experiments.tex && pdflatex -interaction=nonstopmode dsas_experiments.tex && pdflatex -interaction=nonstopmode audit_DSAS.tex && pdflatex -interaction=nonstopmode audit_DSAS.tex
