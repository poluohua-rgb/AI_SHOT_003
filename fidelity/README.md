# Fidelity scores

`npm run fidelity` compares `out/frames` with the reference frames and writes `fidelity/runs/latest.json`.

File `NNNN` is time `(N-1)/30` seconds. Gap-analysis frame `fN` is file `N+1`.

`fidelity/shots.json` holds the reference camera windows. The scorer detects motion from frame-to-frame difference and reports, per shot, how many frames our window starts late or early. `fidelity/baseline.json` is the score of commit `83c3f04`, before this pass.

Reference frames come from `tools/fidelity/ref.sh` (`out/ref`) or, if that has not been run, from `/tmp/ref/frames`.

The pass thresholds live in the fidelity plan. This scorer covers the tier 1 timing and the whole-frame guardrail. Region texture scores and actor boxes land with the capture `--state` and `--id` passes.
