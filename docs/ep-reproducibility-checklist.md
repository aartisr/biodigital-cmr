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
- [x] **Explicit negative/null results reported**: Stage 1a AHA-17 pooling null result (`median ΔTAT = 0.0 ms`) preserved alongside Stage 1b contour-resolved results.
- [x] **Explicit simulation-only scope & license**: `Apache-2.0` (`package.json`), `SimulationBoundaryNotice`, and `CITATION.cff`.

## Pending external release gates (cannot execute inside offline build container)

- [ ] **Zenodo archival DOI**: Tag GitHub release (`v0.1.0-ep-research`), link Zenodo webhook, populate `doi` in `CITATION.cff`.
- [ ] **External `openCARP` / `Chaste` run**: Execute `docs/validation/opencarp-benchmark/niederer_2011.par` and record output via `compareActivationTimesAgainstReference`.
- [ ] **External `PTB-XL` comparison**: Compare modeled Lead II summary distributions against downloaded PhysioNet PTB-XL cohort stats.
- [ ] **Independent domain review**: Structured critique from an academic cardiac electrophysiologist and CMR imaging physicist prior to peer-reviewed submission.
