#!/usr/bin/env bash
# LLM-based experiments (need a model server: see notebooks/DSAS_LLM_Kaggle.ipynb).
# Usage: bash run_llm.sh pilot|full [local|claude] [model]
set -e
PART=${1:-pilot}; LLM=${2:-local}; MODEL=${3:-qwen2.5:7b-instruct}
cd "$(dirname "$0")/experiments"
python3 x03_agentic.py "$PART" --llm "$LLM" --model "$MODEL"
python3 x01_jobgen.py "$PART" --llm "$LLM" --model "$MODEL"
python3 x13_integrated.py "$PART" --llm "$LLM" --model "$MODEL"
python3 x09_context.py "$PART" --llm "$LLM" --model "$MODEL"
for s in x03_agentic x01_jobgen x13_integrated x09_context; do python3 $s.py plot --llm "$LLM" --model "$MODEL"; done
