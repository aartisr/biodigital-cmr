# openCARP / Chaste External Validation Protocol (Stage 5a)

This directory contains the reproducible configuration template to benchmark BD-CMR's continuous Mitchell–Schaeffer monodomain solver against **openCARP** or **Chaste** on identical slab geometry (adapted from *Niederer et al., Phil. Trans. R. Soc. A, 2011*).

> **Status:** External `openCARP`/`Chaste` execution has **not** been run inside the AI Studio build container because PETSc/C++ solver toolchains are not installed in this environment. No reference activation times are fabricated or bundled here.

## How to run externally (Docker)

```bash
# 1. Pull openCARP container image on a local Linux/macOS machine
docker pull opencarp/opencarp:latest

# 2. Run the benchmark slab with the parameter template in this folder
docker run --rm -v "$(pwd)":/work -w /work opencarp/opencarp:latest \
  openCARP +F docs/validation/opencarp-benchmark/niederer_2011.par

# 3. Export activation times at P1..P8 and C (in ms) and compare using:
#    compareActivationTimesAgainstReference('openCARP', refLatMs, candidateLatMs)
```

## Required artifacts to close Stage 5a

1. `opencarp_lat_p1_p8.json` — real activation times exported from `openCARP` at `dx = 0.5, 0.2, 0.1 mm`.
2. `comparison_report.json` — output of `compareActivationTimesAgainstReference` reporting `maeMs`, `rmseMs`, `maxAbsErrorMs`, `meanBiasMs`, and `pearsonR`.
3. `openCARP` version tag and exact commit SHA recorded alongside the output.

## Required artifacts to close Stage 5b (PTB-XL)

1. Download de-identified **PTB-XL** (`Wagner et al., Scientific Data, 2020`) from PhysioNet.
2. Compute QRS duration & fragmentation statistics for normal (`NORM`) vs. anterior/inferior MI (`AMI`/`IMI`) subsets.
3. Run `compareModeledMetricToExternalSummary` and document absolute and relative discrepancies honestly.
