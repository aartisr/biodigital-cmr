# openCARP / Chaste External Validation Protocol (Stage 5a)

This directory contains the reproducible configuration template to benchmark BD-CMR's continuous Mitchell–Schaeffer monodomain solver against **openCARP** or **Chaste** on identical slab geometry (adapted from *Niederer et al., Phil. Trans. R. Soc. A, 2011*).

> **Status:** External `openCARP`/`Chaste` execution has **not** been run inside the AI Studio build container because PETSc/C++ solver toolchains are not installed in this environment. No reference activation times are fabricated or bundled here.

## How to run externally (Docker)

```bash
# 1. Run the turnkey mesh generation + openCARP benchmark script (dx = 0.5, 0.2, 0.1 mm)
bash docs/validation/opencarp-benchmark/run_niederer_opencarp.sh

# 2. Export real activation times at P1..P8 and C (in ms) into:
#    docs/validation/opencarp-benchmark/opencarp_lat_p1_p8.json

# 3. Run the automated comparison CLI to emit comparison_report.json
npm run validate:ep-opencarp -- docs/validation/opencarp-benchmark/opencarp_lat_p1_p8.json
```

## Required artifacts to close Stage 5a

1. `opencarp_lat_p1_p8.json` — real activation times exported from `openCARP` at `dx = 0.5, 0.2, 0.1 mm`.
2. `comparison_report.json` — output of `npm run validate:ep-opencarp` reporting `maeMs`, `rmseMs`, `maxAbsErrorMs`, `meanBiasMs`, and `pearsonR`.
3. `runs/opencarp_version.txt` — exact `openCARP` version tag recorded automatically by `run_niederer_opencarp.sh`.

## Stage 5b status (PTB-XL 1.0.3 / PTB-XL+ 1.0.1) — Complete

Reproducible comparison executed against all `21,799` PhysioNet PTB-XL records (`21,497` paired GE 12SL / UniG QRS measurements) via:

```bash
PTBXL_DIR=/path/to/ptbxl npm run benchmark:ep-ptbxl
```

Real zero-PHI summary statistics and input SHA-256 checksums are saved in `docs/artifacts/ep-ptbxl-comparison-summary.json`.
