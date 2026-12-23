# Independent Academic Review Packet (Stage 6)

> **Purpose:** Ready-to-send technical review dossier for an **academic cardiac electrophysiologist** and a **CMR imaging physicist** evaluating BD-CMR's simulation-only Electrophysiology (EP) research module prior to submission to **JOSS**, **Computing in Cardiology (CinC)**, or **ISEF / Regeneron STS**.

## 1. Exact Scope & Safety Boundary

BD-CMR is an **open-source, simulation-only, hypothesis-generating research platform**. It is **not** a medical device, diagnostic aid, arrhythmia predictor, or ablation-planning tool. All outputs are derived from public de-identified research datasets (**EMIDEC 1.0.1** and **PhysioNet PTB-XL 1.0.3 / PTB-XL+ 1.0.1**) plus synthetic model parameters.

## 2. One-Command Reproduction Block

```bash
# 1. Automated unit & contract test suite
npm test

# 2. TypeScript check & production build
npm run lint && npm run build

# 3. Real 100-case EMIDEC 1.0.1 EP benchmark (seed=20260417)
npm run benchmark:ep-emidec

# 4. Real PhysioNet PTB-XL 1.0.3 / PTB-XL+ 1.0.1 ECG comparison (requires CSVs in $PTBXL_DIR)
PTBXL_DIR=/path/to/ptbxl npm run benchmark:ep-ptbxl

# 5. External openCARP verification (requires Docker on host)
bash docs/validation/opencarp-benchmark/run_niederer_opencarp.sh
```

## 3. Key Artifacts Included for Inspection

| Artifact | Path | What it proves / reports |
| --- | --- | --- |
| Manuscript draft (IMRaD) | `docs/ep-manuscript-draft.md` | Methods, negative/null results, limitations, and exact cohort numbers |
| EMIDEC 100-case summary | `docs/artifacts/ep-emidec-benchmark-summary.json` | Stage 1a null result, Stage 1b polar unwrap, anisotropy sweep, 1D/2D PDE, Sobol UQ |
| EMIDEC per-case tidy CSV | `docs/artifacts/ep-emidec-benchmark-cases.csv` | Case-level paired metrics (`N001`–`P100`), zero PHI |
| PTB-XL+ comparison summary | `docs/artifacts/ep-ptbxl-comparison-summary.json` | SHA-256 traceable real 12SL/UniG QRS & QT distributions vs. modeled TAT |
| openCARP benchmark template | `docs/validation/opencarp-benchmark/` | Parameter file (`niederer_2011.par`) + Docker runner + comparison CLI |
| Reproducibility checklist | `docs/ep-reproducibility-checklist.md` | Verified in-repo checks vs. pending external release gates |

---

## 4. Targeted Questions — Reviewer A (Cardiac Electrophysiologist)

1. **Missing His–Purkinje conduction system:** Does the explicit separation between absolute baseline gap (`modeled TAT` vs. `PTB-XL NORM QRS`) and relative infarct prolongation (`Δ%`) appropriately frame the model's current limitations?
2. **Paired MVO vs. insulating-scar control:** In `Stage 1b`, converting no-reflow label-4 voxels to dead scar reduces total activated tissue, creating an apparent drop in raw `TAT`. Is our `commonHealthyDeltaTatMs` metric the right paired endpoint to isolate conduction detour around MVO?
3. **Anisotropic fiber tensor & ionic kinetics:** Are `fiberAnisotropyRatio` (`1.0–4.0`) and Mitchell–Schaeffer default constants (`τ_in=0.3, τ_out=6.0, τ_open=120, τ_close=150 ms, V_gate=0.13`) reasonable illustrative values for ventricular myocardium?
4. **Fragmentation proxy:** Our PTB-XL+ operational proxy uses automated `R'`/`S'` presence in 12SL features. What caveats should be emphasized when contrasting this with cardiologist-adjudicated fQRS?
5. **Re-entry claims:** Are our phase-singularity / rotor detection disclaimers sufficiently restrained for non-clinical publication?

## 5. Targeted Questions — Reviewer B (CMR Imaging Physicist)

1. **Slice-by-slice polar unwrap (`Stage 1b`):** Does projecting short-axis EMIDEC NIfTI masks (labels 2/3/4) onto a single `(u, v)` mid-wall manifold preserve clinically meaningful narrow surviving channels, or should a future v2 prioritize transmural (endo/mid/epi) layers?
2. **AHA-17 pooling null result (`Stage 1a`):** Is reporting the `0.0 ms` median `ΔTAT` under coarse AHA-17 pooling clearly framed as a cautionary methodological finding against over-aggregating LGE masks?
3. **Interpolation & slice spacing:** What minimum caveats regarding EMIDEC short-axis slice thickness (`~8–10 mm`) and breath-hold registration should appear in the Methods and Limitations?
4. **No-reflow / MVO definition:** Are EMIDEC label-4 counts and derived footprints accurately labeled without over-claiming histological certainty?
5. **Zero-PHI governance:** Are there any risks in publishing `ep-emidec-benchmark-cases.csv` or `ep-ptbxl-comparison-summary.json`?

---

## 6. Reviewer Sign-Off & Critique Table (Fill Externally)

| Field | Reviewer A (EP) | Reviewer B (CMR Physics) |
| --- | --- | --- |
| Full Name & Credentials | _Pending_ | _Pending_ |
| Institution / Affiliation | _Pending_ | _Pending_ |
| ORCID iD | _Pending_ | _Pending_ |
| Review Date | _Pending_ | _Pending_ |
| Major Revisions Required | _Pending_ | _Pending_ |
| Minor Revisions Required | _Pending_ | _Pending_ |
| Overall Recommendation | _Pending_ | _Pending_ |
| Signature / Email Verification | _Pending_ | _Pending_ |
