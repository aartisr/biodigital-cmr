# Cardiac Electrophysiology (EP) — Groundbreaking Research Plan

## 1. Honest baseline assessment

| Dimension | Starting baseline (v1 EP module) | Why |
| --- | --- | --- |
| Prototype / interactive demo | **8.5 / 10** | Clean 3D ventricular shell, live wavefronts, Eikonal LAT map, S1–S2 pacing, virtual IEGMs with calipers, Bio-Mesh vs. ablation hypothesis sandbox, and plug-and-play SDK. |
| Publishable groundbreaking research | **4.5 / 10** | Uses synthetic presets on a coarse isotropic 2D-manifold shell without real MRI mask projection, fiber anisotropy, uncertainty bands, cohort-scale evaluation, or external solver validation. |

This document defines the exact scientific, engineering, and validation milestones required to move BD-CMR's EP module from a strong educational prototype into a rigorous, reproducible, peer-reviewable computational cardiology study.

### Non-clinical research boundary

All outputs from BD-CMR and its EP engine are **simulation-only, hypothesis-generating research artifacts**. Nothing in this plan authorizes diagnostic claims, ablation targeting, treatment advice, or unverified clinical risk scoring. Every benchmark, figure, and CSV exported by the pipeline must retain its provenance state and explicit limitations.

---

## 2. Core falsifiable research hypothesis

To be publishable, the software must answer a **specific, falsifiable mechanistic question** rather than merely visualizing waves:

> **Primary Hypothesis (H1 — Microvascular Obstruction / No-Reflow Anchor Effect):**  
> On real late-gadolinium-enhancement cardiac MRI (EMIDEC dataset, `n = 100`: `33 N*` normal, `67 P*` pathological), does the presence of **no-reflow / microvascular obstruction (label 4)** modeled as a non-conductive insulating core produce a **statistically separable increase in Total Activation Time (TAT), slow-zone burden, and composite isthmus vulnerability** compared against a **damage-matched control** with identical total affected footprint and label 4 modeled as slow-conducting border-zone tissue—and does that effect persist across realistic uncertainty ranges in border-zone conduction velocity, refractory period dispersion, and helical fiber anisotropy?

> **Secondary Hypothesis (H2 — Fiber Anisotropy Sensitivity):**  
> How strongly does introducing helical myocardial fiber anisotropy (`1.0×` isotropic → `3.0×` longitudinal-to-transverse velocity ratio) shift activation detour times and rank-order sensitivity compared to border-zone conduction velocity and effective refractory period (ERP) dispersion?

### Controlled experimental design

| Arm | EMIDEC label 2 (myocardium) | EMIDEC label 3 (infarct) | EMIDEC label 4 (no-reflow) | Purpose |
| --- | --- | --- | --- | --- |
| **Matched control (`infarctOnly`)** | Healthy baseline CV | Border-zone + scar core | Modeled as slow-conducting border zone (`cv > 0`) | Identical damaged footprint without extra insulating anchor |
| **MVO arm (`infarctPlusNoReflow`)** | Healthy baseline CV | Border-zone + scar core | Modeled as non-conductive insulating core (`cv = 0`) | Isolates solely the insulating-anchor effect of label 4 |

Both arms share **identical Common Random Numbers (CRN)** parameter draws during Monte Carlo sensitivity analysis so paired deltas isolate structural topology rather than sampling noise.

---

## 3. Staged roadmap to groundbreaking research

### Stage 0 — Scope, provenance, and safety baseline
- Keep all datasets counts-only or public de-identified research cohorts (EMIDEC `N*`/`P*` IDs only; zero PHI).
- Tag every EP substrate with explicit `provenance`: `AUTHORED_PRESET`, `PATIENT_PHENOTYPE`, `EMIDEC_MASK`, or `CUSTOM_JSON`.
- Enforce automated tests verifying simulation-only framing and zero diagnostic wording.

### Stage 1 — Real EMIDEC NIfTI mask → EP substrate adapter
- Consume BD-CMR's existing `projectEmidecMaskToAha17` (which validates explicit NIfTI `sform`/`qform` affines and ≥3 short-axis slices) directly from real `.nii.gz` masks.
- Map AHA-17 LV segments (basal 1–6, mid 7–12, apical 13–16, apex 17) deterministically onto BD-CMR's wrapped ventricular `(u, v)` manifold.
- Support paired `EXCLUDE_INSULATOR` (matched control) vs. `INCLUDE_INSULATOR` (no-reflow anchor) generation for every case.
- **Future refinement (Stage 1b):** Replace coarse AHA-17 sector pooling with slice-by-slice polar unwrapping directly on the 3D endocardial/epicardial mask contour to preserve thin surviving conducting channels (isthmuses) that sector averaging blurs.

### Stage 2 — Anisotropic myocardial fiber conduction & PDE solver upgrade
- **Stage 2a (In-scope now):** Add directional helical fiber orientation (`fiberAnisotropyRatio` ∈ `[1.0, 4.0]`, `fiberAngleDeg`) into both the weighted Dijkstra Eikonal LAT solver and the excitable-media wave simulator using geometric-mean-preserving directional scaling (`√r` longitudinal, `1/√r` transverse) while keeping `r = 1.0` bit-identical to the isotropic baseline.
- **Stage 2b (Next major research milestone):** Add a continuous **reaction–diffusion PDE solver** (Mitchell–Schaeffer or Aliev–Panfilov monodomain model) compiled via WebAssembly or run inside a WebWorker with explicit CFL stability checking and mesh-convergence study (`dx` = 0.5 mm, 1.0 mm, 2.0 mm). This enables true source–sink mismatch, wavefront curvature block, spiral-wave breakup, and restitution-driven alternans—phenomena discrete cellular automata cannot capture faithfully.

### Stage 3 — Monte Carlo sensitivity & uncertainty quantification (UQ)
- Implement deterministic seeded PRNG (`mulberry32`) Monte Carlo sweeps across:
  - Border-zone conduction velocity (`±25%`)
  - Border-zone ERP offset (`±20 ms`)
  - Helical fiber anisotropy ratio (`±0.45`)
  - Region boundary radius jitter (`±12%`)
- Report `mean`, `std`, `min`, `p5`, `p25`, `median`, `p75`, `p95`, and `max` for TAT, mean CV, ERP dispersion, slow-zone count, and composite isthmus index.
- Compute **Spearman rank correlation (`ρ`)** between each perturbed parameter and key outputs to expose which physical assumption dominates uncertainty.
- Implement **Common Random Numbers (CRN) paired comparison** for exact paired delta distributions (`Δp5–Δp95`, fraction positive/negative).
- **Future refinement (Stage 3b):** Upgrade from random sampling to Latin Hypercube / Sobol quasi-Monte Carlo sequences for full first- and total-order variance decomposition (`S_i`, `S_Ti`).

### Stage 4 — Reproducible cohort-scale benchmark runner
- Build a zero-mock Node.js CLI script (`scripts/run-ep-research-benchmark.ts`) that parses all 100 real EMIDEC `.nii.gz` masks locally via BD-CMR's `readNiftiFile` + `projectEmidecMaskToAha17`.
- Produce deterministic, version-stamped JSON and tidy CSV artifacts inside `docs/artifacts/` containing:
  - Case counts (`normal`, `pathological`, `withNoReflow`, `skipped` + explicit skip reasons)
  - Per-case paired deltas (`infarctOnly` vs. `infarctPlusNoReflow`)
  - Subgroup summaries (normal `N*` vs. infarct-only `P*` vs. infarct+no-reflow `P*`)
  - Anisotropy sweep summary (`1.0×`, `2.0×`, `3.0×`)
  - Script commit/schema/seed metadata for exact one-command reproduction.

### Stage 5 — External biophysical & clinical-signal validation (*NOT YET EXECUTED*)
A paper cannot claim groundbreaking accuracy until validated against independent gold standards:
1. **Solver verification (code-to-code benchmark):** Run identical slab and scar-isthmus geometries in **openCARP** or **Chaste** (and compare against the classic Niederer et al. 2011 N-version cardiac EP benchmark). Report absolute activation-time error (MAE, RMSE), CV error, and block-window agreement.
2. **Surface ECG comparison:** Compare modeled pseudo-Lead II / 12-lead torso-forward signals (QRS duration, fragmentation, dispersion proxies) against de-identified **PTB-XL** cohort distributions (e.g., normal sinus vs. anterior/inferior MI classes) with honest effect sizes and failure modes.
3. **Domain review:** Structured review by at least one academic cardiac electrophysiologist and one CMR imaging physicist auditing model assumptions, label semantics, and boundary-case artifacts.

### Stage 6 — Open-science reproducibility, packaging & publication
- Pin exact dataset version (EMIDEC 1.0.1 citation), software release tag, and Zenodo **DOI**.
- Include an automated reproduction command (`npm run benchmark:ep-emidec`), environment lockfile (`package-lock.json`), and license (`Apache-2.0`).
- Publish negative results and failure cases (e.g., cases where AHA-17 pooling loses a thin channel, or where no-reflow shows negligible delta).
- Target venues (in ascending order of validation requirement):
  - **Science fair / student research:** Regeneron STS / ISEF (strong with Stages 1–4 complete + honest Stage 5 roadmap).
  - **Open-source scientific software:** *Journal of Open Source Software (JOSS)* (requires clean API, tests, documentation, reproducible benchmark).
  - **Peer-reviewed cardiology engineering:** *Computing in Cardiology (CinC)* (requires Stages 1–4 + initial Stage 5a openCARP comparison).
  - **Top-tier computational cardiology:** *IEEE TBME / Medical Image Analysis / Europace / Circulation: A&E* (requires Stage 1b 3D mesh + Stage 2b reaction–diffusion PDE + full Stage 5 validation).

---

## 4. Threats to validity & what must NOT be claimed yet

| Claim | Allowed today? | Required evidence first |
| --- | --- | --- |
| "Reproducible paired hypothesis test on 100 real EMIDEC MRI masks" | **Yes** (once Stage 4 runs) | Automated CLI artifact + passing unit tests |
| "Quantifies parameter sensitivity and uncertainty bounds under explicit assumptions" | **Yes** (once Stage 3 runs) | Seeded CRN Monte Carlo + Spearman `ρ` |
| "Matches biophysical cardiac PDE accuracy" | **No** | Stage 2b monodomain PDE + Stage 5a openCARP/Niederer benchmark |
| "Predicts patient-specific VT risk or guides catheter ablation" | **No** | Prospective/retrospective clinical cohort with outcome labels, ethics approval, and regulatory clearance |
| "Validated against clinical ECGs" | **No** | Stage 5b PTB-XL / matched CMR-ECG dataset evaluation |

---

## 5. Key references to cite in the final manuscript

1. Lalande A. et al. *Emidec: A Database Usable for the Automatic Evaluation of Myocardial Infarction from Delayed-Enhancement Cardiac MRI.* Data, 2020.
2. Niederer S. A. et al. *Verification of cardiac tissue electrophysiology simulators using an N-version benchmark.* Phil. Trans. R. Soc. A, 2011.
3. Plank G. et al. *The openCARP simulation environment for cardiac electrophysiology.* Comput. Methods Programs Biomed., 2021.
4. Mitchell C. C. & Schaeffer D. G. *A two-current model for the dynamics of cardiac membrane.* Bull. Math. Biol., 2003.
5. Wagner P. et al. *PTB-XL, a large publicly available electrocardiography dataset.* Scientific Data, 2020.
6. Cerqueira M. D. et al. *Standardized myocardial segmentation and nomenclature for tomographic imaging of the heart (AHA-17).* Circulation, 2002.
