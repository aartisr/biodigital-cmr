# Resolution, Anisotropy, and Parameter Uncertainty Dominate Modeled Post-Infarct Activation Beyond No-Reflow Pooling: A Reproducible Benchmark on EMIDEC 1.0.1

> **Status:** Draft preprint skeleton (simulation-only research). External `openCARP`/`Chaste` code-to-code validation and `PTB-XL` ECG comparison are **pending** (`[PENDING STAGE 5]`). Not for clinical use.

## Abstract

Computational modeling of post-myocardial-infarction (MI) electrophysiology frequently relies on coarse regional summaries (e.g., AHA-17 segments) or single deterministic parameter sets, risking over-interpretation of microvascular obstruction (no-reflow) geometry. We present an open-source, reproducible TypeScript/Web electrophysiology research module integrated into **BD-CMR** that couples real late-gadolinium-enhancement cardiac MRI masks (**EMIDEC 1.0.1**, `n = 100`: `33` normal, `27` infarct-only, `40` infarct with no-reflow) with (i) paired AHA-17 and direct slice-by-slice polar unwrapping, (ii) symmetric helical fiber anisotropy, (iii) a continuous Mitchell–Schaeffer monodomain reaction–diffusion PDE verifier, and (iv) Latin Hypercube / Saltelli–Jansen Sobol global sensitivity analysis. Across all 100 masks (`0` skipped), coarse AHA-17 pooling produced a null paired no-reflow activation-time shift (median `ΔTAT = 0.0 ms`, `0/40` positive), whereas direct slice-by-slice unwrapping resolved narrow surviving channels (median `4` cells, max `28`) and revealed rim-pacing detour delays up to `+55.6 ms` (`2/40` positive, median `0.0 ms`) once dead-core tail bias was removed. By contrast, helical fiber anisotropy (`1.0×` → `3.0×`) shifted median pathological activation time by `31.3 ms`, and global Sobol variance decomposition identified border-zone conduction velocity (`±25%`, `S_Ti = 0.783`) as the dominant uncertainty driver.

## 1. Introduction

Post-MI scar heterogeneity—specifically surviving border-zone corridors and embedded microvascular obstruction (no-reflow, EMIDEC label 4)—is linked to re-entrant arrhythmia vulnerability. However, many lightweight simulation tools omit real MRI geometry, fiber anisotropy, uncertainty quantification (UQ), and negative-result reporting. This work tests two falsifiable hypotheses on real de-identified LGE-CMR masks using strictly reproducible, zero-PHI computational experiments.

## 2. Methods

- **Dataset:** Publicly released EMIDEC 1.0.1 dataset (`Lalande et al., Data, 2020`), `n = 100` short-axis LGE-CMR masks (labels: `2` myocardium, `3` infarct, `4` no-reflow/MVO).
- **Paired experimental arms:**
  - *Matched control (`EXCLUDE_INSULATOR`):* label-4 footprint modeled as slow-conducting border-zone tissue.
  - *MVO arm (`INCLUDE_INSULATOR`):* identical spatial footprint with label-4 modeled as a zero-conductivity insulating anchor.
- **Spatial projection:** Stage 1a uses BD-CMR's `projectEmidecMaskToAha17`; Stage 1b (`emidecPolarUnwrap.ts`) directly unwraps short-axis slices onto a wrapped `40×26` `(u, v)` ventricular manifold with explicit `sform`/`qform` validation.
- **Conduction solvers:** Weighted Dijkstra Eikonal solver with symmetric helical fiber anisotropy (`√r` longitudinal / `1/√r` transverse) plus a continuous 2D Mitchell–Schaeffer monodomain PDE solver (`mitchellSchaefferPde.ts`) with explicit von Neumann/CFL checking.
- **Uncertainty & sensitivity:** Deterministic `mulberry32` Common Random Numbers (`seed = 20260417`) and stratified Latin Hypercube + centered Saltelli/Jansen Sobol indices (`epGlobalSensitivity.ts`).
- **Metric bias correction:** Because converting slow interior cells to dead scar removes late activation tails from excitable-tissue `max(LAT)`, Stage 1b additionally reports **common-healthy-tissue detour `ΔTAT`** over cells classified `HEALTHY` in both arms.

## 3. Results

### 3.1 AHA-17 pooling vs. direct slice-by-slice polar unwrapping (`n = 100`)

- `33` normal cases (`TAT = 159.4 ms`, `0` slow zones, isthmus index `0`) cleanly separated from `27` pathological cases without MVO (`median TAT = 167.6 ms`, IQR `159.8–181.6 ms`).
- **Stage 1a (AHA-17):** Paired MVO `ΔTAT` median `0.0 ms` (IQR `0.0 to 0.0 ms`, `0/40` positive); `ΔSlowZones` median `-11.5` cells.
- **Stage 1b (polar unwrap):** Preserved a median of `4` narrow surviving channel cells per pathological case (IQR `1–8`, max `28`). Common-healthy-tissue `ΔTAT` remained median `0.0 ms` under remote pacing (max `+0.3 ms`) and `0.0 ms` under rim pacing (`2/40` positive, max `+55.6 ms`, `17/40` negative, `21/40` zero).

### 3.2 Helical fiber anisotropy sweep (`n = 67` pathological)

| Anisotropy ratio (`L:T`) | Median TAT (ms) | IQR (ms) |
| --- | --- | --- |
| `1.0×` (isotropic) | `178.5` | `170.6–195.0` |
| `2.0×` (helical) | `166.2` | `160.1–182.0` |
| `3.0×` (helical) | `147.2` | `140.9–161.6` |

### 3.3 Continuous Mitchell–Schaeffer PDE verification

- **1D cable convergence (`converged = true`):** `dx = 2.0 mm` (`37.31 cm/s`, APD90 `284.2 ms`), `1.0 mm` (`41.44 cm/s`, `285.0 ms`), `0.5 mm` (`43.77 cm/s`, `285.4 ms`). Fine-to-medium CV error decreased from `14.76%` (coarse) to `5.32%` (medium).
- **2D representative MVO case (`Case P001`):** Matched healthy-patch stimulus achieved capture in both arms (`ctrlActivatedFraction = 0.819`, `TAT = 219.8 ms` vs. `mvoActivatedFraction = 0.951`, `TAT = 196.4 ms`, `ΔTAT = -23.4 ms`, `mvoBlockDetected = false`).

### 3.4 Global sensitivity (Latin Hypercube / Sobol, `border-zone-vt`, `N = 28`, `168` evals)

- Border-zone CV (`±25%`): `S_Ti = 0.783` (dominant driver; `S_i = 0.993` reflects finite-sample estimator variance at `N = 28`).
- Fiber anisotropy ratio: `S_Ti = 0.123` (`S_i = 0.140`).
- Contour radius jitter (`±12%`): `S_Ti = 0.098` (`S_i = 0.152`).
- Border-zone ERP (`±20 ms`): `S_Ti = 0.000` (`S_i = 0.000`).

### 3.5 External validation

- **openCARP / Chaste (Niederer et al. 2011):** `[PENDING STAGE 5a — template ready in docs/validation/opencarp-benchmark/niederer_2011.par]`
- **PTB-XL surface ECG comparison:** `[PENDING STAGE 5b]`

## 4. Limitations & Conclusion

Current solves collapse transmural wall thickness onto a 2D-manifold shell and use synthetic literature-scale conduction velocities and refractory periods. Nonetheless, running paired controls honestly exposes that **modeling assumptions (spatial unwrapping resolution, fiber anisotropy, and border-zone CV) outweigh pooled AHA-17 no-reflow anchoring**—underscoring the value of transparent uncertainty quantification and negative-result reporting in computational cardiology.

## Reproduction

```bash
npm test
npm run benchmark:ep-emidec
```
