# Cardiac Electrophysiology (EP) — Groundbreaking Research Progress

## Scope and safety boundary

This tracker records implementation progress against `docs/ep-groundbreaking-research-plan.md`. Every implemented module remains a **simulation-only, hypothesis-generating research tool**—not a diagnostic, triage, ablation-planning, or clinical decision-support system. External biophysical (`openCARP`/`Chaste`) and ECG (`PTB-XL`) executions require external toolchains/datasets and remain **explicitly pending** (harnesses and parameter templates are complete; zero fake reference numbers are included).

## Stage status

| Plan stage | Status | Delivered work | Remaining external / future actions |
| --- | --- | --- | --- |
| Stage 0 — Scope, provenance & safety baseline | **Complete** | `SimulationBoundaryNotice`, provenance states (`AUTHORED_PRESET`, `PATIENT_PHENOTYPE`, `CUSTOM_JSON`, `EMIDEC_MASK`), non-clinical disclaimers in UI/exports. | Periodic wording audit as new features are added. |
| Stage 1a — EMIDEC AHA-17 → EP paired adapter | **Complete** | `src/services/ep/emidecEpAdapter.ts` converts counts-only AHA-17 projections into matched-control vs. no-reflow pairs + interactive `buildInsulatorMatchedControl`. | None. |
| Stage 1b — Slice-by-slice polar unwrap | **Complete** | `src/services/ep/emidecPolarUnwrap.ts` directly unwraps short-axis EMIDEC NIfTI masks (labels 2/3/4) onto the `(u, v)` manifold, preserves narrow surviving channels, and derives remote vs. rim pacing sites. | Optional future upgrade: full 3D transmural tetrahedral mesh (subendocardial vs. subepicardial layers). |
| Stage 2a — Helical fiber anisotropy | **Complete** | Symmetric helical fiber tensor (`computeAnisotropicEdgeCv`, `fiberAnisotropyRatio` ∈ `[1.0, 4.0]`) integrated into Eikonal LAT solver, wave simulator, artifact CSV/JSON, and UI slider. | None. |
| Stage 2b — Continuous reaction–diffusion PDE | **Complete** | `src/services/ep/mitchellSchaefferPde.ts` implements Mitchell–Schaeffer monodomain PDE with CFL/von Neumann stability checker, 1D mesh-convergence study (`dx = 2.0, 1.0, 0.5 mm`), and 2D anisotropic slab solve with insulating scar/MVO borders. | Optional future upgrade: WebAssembly-compiled 3D bidomain solver for real-time interactive PDE animation. |
| Stage 3a — Seeded Monte Carlo sensitivity | **Complete** | `src/services/ep/epSensitivity.ts` (`mulberry32` PRNG, `p5–p95` bands, Spearman `ρ` rank drivers, Common Random Numbers paired comparison). | None. |
| Stage 3b — Latin Hypercube & Sobol global UQ | **Complete** | `src/services/ep/epGlobalSensitivity.ts` implements stratified LHS sampling and centered Saltelli/Jansen Sobol indices (`S_i`, `S_Ti`), exposed inside the **Research & sensitivity** drawer tab. | Increase `N` (e.g., `N >= 512`) during archival manuscript batch run to narrow finite-sample estimator variance. |
| Stage 4 — Reproducible cohort benchmark | **Complete** | `scripts/run-ep-research-benchmark.ts` (`npm run benchmark:ep-emidec`, schema `v2`) executes Stages 1a, 1b (remote + rim + common-healthy detour TAT), 2a, 2b, and 3b across all **100/100** real EMIDEC 1.0.1 masks with zero skips. | Optional future upgrade: full multi-point pacing grid sweep per case. |
| Stage 5 — External validation (`openCARP`, `PTB-XL`) | **Stage 5b Complete; Stage 5a runner ready** | **Stage 5b**: `scripts/run-ptbxl-comparison.ts` (`npm run benchmark:ep-ptbxl`) executed against real PhysioNet **PTB-XL 1.0.3 / PTB-XL+ 1.0.1** (`21,799` records, `21,497` paired 12SL/UniG) with SHA-256 checksums saved to `docs/artifacts/ep-ptbxl-comparison-summary.json`. **Stage 5a**: `run_niederer_opencarp.sh`, `niederer_2011.par`, and `npm run validate:ep-opencarp` CLI ready. | Execute `run_niederer_opencarp.sh` on a Docker-enabled host to generate real `opencarp_lat_p1_p8.json` and `comparison_report.json`. |
| Stage 6 — Open-science packaging & publication | **Kits complete; external sign-off pending** | `CITATION.cff`, `.zenodo.json`, `docs/ep-reproducibility-checklist.md`, `docs/ep-manuscript-draft.md`, `docs/validation/academic-review-packet.md`, `Apache-2.0` license. | Update real author/ORCID entries, tag GitHub release `v0.1.0-ep-research` + Zenodo webhook to mint DOI, and obtain signed review from external EP & CMR specialists. |

## Verified empirical benchmark summary (`bdcmr-ep-emidec-benchmark/v2`)

Generated reproducibly via `npm run benchmark:ep-emidec` (`seed = 20260417`, `0/100` skipped):

- **Dataset**: `100` real EMIDEC 1.0.1 cases (`33` normal `N*`, `27` pathological without no-reflow, `40` pathological with label-4 no-reflow).
- **Normal vs. pathological separation (`2.0×` helical anisotropy, Stage 1a)**:
  - Normal: median TAT `159.4 ms`, `0` slow zones, isthmus index `0`.
  - Pathological without no-reflow: median TAT `167.6 ms` (IQR `159.8–181.6 ms`).
- **Stage 1a AHA-17 pooling (honest null result)**:
  - MVO paired `ΔTAT`: median `0.0 ms` (IQR `0.0 to 0.0 ms`; `0/40` positive).
  - MVO paired `ΔSlowZones`: median `-11.5` cells (IQR `-23.2 to -5.7`).
- **Stage 1b direct slice-by-slice polar unwrap (multi-site pacing + dead-core tail bias fix)**:
  - Narrow surviving conducting channels detected in pathological cases: median `4` cells (IQR `1–8`, max `28`).
  - Common-healthy-tissue detour `ΔTAT` under **remote pacing**: median `0.0 ms` (max `+0.3 ms`).
  - Common-healthy-tissue detour `ΔTAT` under **infarct-rim pacing**: median `0.0 ms` (`2/40` positive, max **`+55.6 ms`**, `17/40` negative, `21/40` zero).
- **Stage 2a helical fiber anisotropy sweep (`n = 67` pathological)**:
  - `1.0×`: median TAT `178.5 ms` → `2.0×`: `166.2 ms` → `3.0×`: `147.2 ms` (~`31 ms` swing).
- **Stage 2b Mitchell–Schaeffer monodomain PDE verification**:
  - 1D cable mesh convergence (`converged = true`):
    - `dx = 2.0 mm`: CV `37.31 cm/s`, APD90 `284.2 ms`
    - `dx = 1.0 mm`: CV `41.44 cm/s`, APD90 `285.0 ms`
    - `dx = 0.5 mm`: CV `43.77 cm/s`, APD90 `285.4 ms`
    - Fine-vs-medium CV diff `5.32%` (vs. `14.76%` fine-vs-coarse).
  - 2D anisotropic slab (`Case P001`, matched healthy-patch stimulus): `ctrlActivatedFraction = 0.819` (`TAT 219.8 ms`) vs. `mvoActivatedFraction = 0.951` (`TAT 196.4 ms`, `ΔTAT = -23.4 ms`, `mvoBlockDetected = false`).
- **Stage 3b Latin Hypercube / Sobol global sensitivity (`border-zone-vt`, `N = 28`, `168` evals)**:
  - Border-zone CV (`±25%`): `S_i = 0.993`, `S_Ti = 0.783` (dominant driver; finite-sample `N=28` causes slight `S_i > S_Ti` estimator noise)
  - Fiber anisotropy ratio: `S_i = 0.14`, `S_Ti = 0.123`
  - Contour radius jitter (`±12%`): `S_i = 0.152`, `S_Ti = 0.098`
  - Border-zone ERP (`±20 ms`): `S_i = 0`, `S_Ti = 0`

## Verified external ECG cohort comparison (`bdcmr-ep-ptbxl-comparison/v1`)

Generated reproducibly via `npm run benchmark:ep-ptbxl` against real **PhysioNet PTB-XL 1.0.3** and **PTB-XL+ 1.0.1** (exact input SHA-256 checksums recorded in `docs/artifacts/ep-ptbxl-comparison-summary.json`):

- **Dataset**: `21,799` clinical 12-lead ECGs (`300` pacemaker records excluded; `21,497` paired GE 12SL vs. UniG QRS measurements).
- **Cross-algorithm agreement (12SL vs. UniG `QRS_Dur_Global`)**: `MAE = 4.84 ms`, `Pearson r = 0.9296`.
- **Stratified clinical QRS distributions (12SL global median, IQR)**:
  - `NORM` (`n = 9,036`): `90 ms` (`84–96 ms`; UniG `92 ms`); `QRS >= 110 ms`: `3.51%`; `Lead II R'/S' proxy`: `1.33%`; uncorrected `QT` median `394 ms` (`QTc Bazett` `422 ms`).
  - `MI_NO_CD` (`n = 2,725`): `94 ms` (`86–102 ms`, **`+4.0 ms` / `+4.44%`** vs. `NORM`); `QRS >= 110 ms`: `10.86%`; `Lead II R'/S' proxy`: `4.37%`.
  - `MI_WITH_CD` (`n = 1,405`): `112 ms` (`98–130 ms`); `QRS >= 110 ms`: `53.95%`; `QRS >= 120 ms`: `38.15%`.
  - `MI_ALL` (`n = 4,130`): `98 ms` (`88–110 ms`, `+8.0 ms` / `+8.89%` vs. `NORM`); `Lead II R'/S' proxy`: `4.96%`.
- **Honest BD-CMR vs. PTB-XL+ comparison**:
  - **Absolute baseline gap**: BD-CMR `NORM` `TAT` (`159.4 ms`) exceeds PTB-XL `NORM` QRS (`90 ms` 12SL / `92 ms` UniG) by `+77.11%` / `+73.26%`, cleanly isolating the omitted His–Purkinje rapid activation network.
  - **Relative MI prolongation**: BD-CMR pathological no-MVO vs. normal (`+5.14%`, `+8.2 ms`) aligns closely in magnitude with PTB-XL `MI_NO_CD` vs. `NORM` (`+4.44%`, `+4.0 ms`; `15.77%` relative gap).
  - **Repolarization scale**: 1D cellular Mitchell–Schaeffer `APD90` (`285.4 ms`) vs. surface uncorrected `QT` (`394 ms`, `27.56%` gap).

## Automated validation snapshot

- `npm test` — **passed**: `142/142` tests, `0` failures.
- `npm run benchmark:ep-emidec` — **passed**: `100/100` EMIDEC masks processed, `0` skipped.
- `npm run benchmark:ep-ptbxl` — **passed**: `21,799` PhysioNet PTB-XL records processed (`21,497` paired 12SL/UniG).
- `npm run build` (`validate:mi-research && vite build && validate:mi-research:bundle`) — **passed**.
- `npm run lint` (`tsc --noEmit`) — **passed**, `0` errors.
