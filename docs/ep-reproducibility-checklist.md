# Open-Science Reproducibility Checklist (Stage 6)

Target venues: **ISEF / Regeneron STS**, **JOSS** (*Journal of Open Source Software*), **Computing in Cardiology (CinC)**.

## Verified in-repository reproducibility

- [x] **Exact dependency lockfile**: `package-lock.json` committed; Node.js `>=22.6 <23`.
- [x] **One-command automated unit & contract tests**: `npm test`
- [x] **One-command TypeScript lint & production bundle check**: `npm run lint && npm run build`
- [x] **One-command real 100-case EMIDEC benchmark**: `npm run benchmark:ep-emidec`
  - Fixed PRNG seed (`20260417`) recorded inside every JSON output.
  - Emits counts-only, zero-PHI JSON and tidy CSV artifacts in `docs/artifacts/`.
  - Includes **both** coarse AHA-17 pooling (`Stage 1a`) and direct slice-by-slice polar unwrapping (`Stage 1b`) plus multi-site pacing (`remote` vs. `infarct rim`).
  - Includes **real** Mitchell–Schaeffer monodomain PDE mesh-convergence verification (`dx = 2.0, 1.0, 0.5 mm`).
  - Includes **real** Latin Hypercube + Saltelli/Jansen Sobol global sensitivity (`S_i`, `S_Ti`).
- [x] **One-command real PTB-XL 1.0.3 / PTB-XL+ 1.0.1 ECG comparison**: `npm run benchmark:ep-ptbxl`
  - Processed `21,799` PhysioNet ECG records (`300` pacemaker records excluded; `21,497` paired GE 12SL vs. UniG QRS records, `r = 0.9296`, `MAE = 4.84 ms`).
  - Records exact SHA-256 checksums of all 4 source CSVs in `docs/artifacts/ep-ptbxl-comparison-summary.json`.
  - Reports both the honest absolute baseline gap (`159.4 ms` modeled TAT vs. `90 ms` NORM QRS due to omitted His–Purkinje network) and relative MI prolongation (`+5.14%` modeled vs. `+4.44%` PTB-XL MI without CD).
- [x] **Explicit negative/null results reported**: Stage 1a AHA-17 pooling null result (`median ΔTAT = 0.0 ms`) preserved alongside Stage 1b contour-resolved results and PTB-XL baseline gap.
- [x] **Explicit simulation-only scope & license**: `Apache-2.0` (`package.json`), `SimulationBoundaryNotice`, `CITATION.cff`, and `.zenodo.json`.

## Pending external release gates (require external host/accounts/human reviewers)

- [ ] **Zenodo archival DOI**: `.zenodo.json` & `CITATION.cff` prepared; connect GitHub webhook on Zenodo, publish release tag `v0.1.0-ep-research`, replace placeholder creators with real names/ORCIDs, and populate `doi` in `CITATION.cff`.
- [ ] **External `openCARP` / `Chaste` run**: Docker runner (`docs/validation/opencarp-benchmark/run_niederer_opencarp.sh`) and CLI comparator (`npm run validate:ep-opencarp`) ready; execute on a Docker-enabled host to generate real `opencarp_lat_p1_p8.json` and `comparison_report.json`.
- [ ] **Independent domain review**: Structured review dossier prepared at `docs/validation/academic-review-packet.md`; collect signed critique from an academic cardiac electrophysiologist and CMR imaging physicist prior to peer-reviewed submission.
