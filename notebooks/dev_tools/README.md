Development tools used to test the Kaggle notebook before running it on Kaggle:
`fake_server.py` serves an OpenAI-compatible endpoint backed by the mock model
(`experiments/llm_harness.py: MockClient`); `sim.py` executes the notebook cells in a
simulated Kaggle tree (paths under `/tmp/sim/kaggle`, to be adapted); `make_nb.py` builds
the notebook. The mock model's outputs are not results.
