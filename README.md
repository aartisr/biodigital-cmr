# BD-CMR

BD-CMR is a browser-based cardiovascular **research and education prototype**. The current app pairs real, anonymized EMIDEC cardiac MRI cases with clearly labeled schematic hearts and simulations. It does not measure a person's live physiology, diagnose disease, demonstrate treatment efficacy, or provide care guidance.

**This README describes the repository checkout as of 2026-12-23. The [published site](https://bdcmr.ai-aarti.com) may run a different revision.** The [current implementation guide](./docs/current-implementation.md) contains the detailed data and verification boundaries.

## Explore the app

The homepage presents a guided Case P069 example and a separate route to all 100 records. Both lead into a five-step journey: choose a case, inspect its MRI, see the schematic twin heart, explore electrical activity, and interpret the evidence. The shared case selector and browser show **all 100 EMIDEC training cases**. Search by case ID, age, sex, FEVG, or label; filter by normal/infarct group, no-reflow annotation, and visualization readiness; sort by case ID, source age, or annotated infarct fraction. The ten previously curated examples remain a one-click filter. No MRI volume loads until a case is chosen; direct links to a model view use P069 as a default. The 88 KB production catalog contains precomputed mask counts, so search and filtering do not download MRI volumes. The browser loads a selected volume on demand and caches a few recent cases.

In this checkout, **86 cases** pass the app's MRI/mask spatial-grid check. **Fourteen cases** remain searchable with their source records and mask summaries, but their combined imaging and model views are marked unavailable. This is a software compatibility check, not a judgment about the source dataset's clinical quality.

| View | What it shows | What it does not establish |
| --- | --- | --- |
| Case record | Source case text, mask voxel counts, and alignment status | Current clinical chart or validated scar measurement |
| Twin heart | 2D and 3D schematic anatomy with selected-mask segment markers | Patient-specific reconstructed anatomy or measured contraction |
| EP mapping | Mask-derived substrate in the EP model | Measured electrical propagation, ECG, rotor diagnosis, or treatment effect |
| Source MRI | Selected MRI slices, label overlays, and a 3D mask surface | Clinical image interpretation or independent confirmation of labels |
| Other workspaces | The earlier overview, monitoring, imaging, therapy, review, MI scenario, QSRE, math, and integration screens, linked to the selected case | EMIDEC telemetry, longitudinal outcomes, measured stiffness, or real treatment history |

The **case record and MRI/mask files are source data**. The 2D/3D twin heart is generic illustration with mask-derived marker counts. The EP model and the other workspaces generate examples. The legacy simulation bridge carries the selected EMIDEC ID, age, sex, and source FEVG value into older views, then uses arbitrary scenario parameters for unsupported fields. A label such as “patient” in a legacy component is not evidence that its generated values were measured for that case. See the [field-level explanation](./docs/current-implementation.md).

## Source, terms, and distribution

EMIDEC contains real anonymized delayed-enhancement MRI examinations, case text, and expert-reviewed masks from the University Hospital of Dijon. Its [official dataset page](https://emidec.com/dataset) specifies the citation, CC BY-NC-SA 4.0, and noncommercial scientific-research terms. Expert review does not make labels 100% error-free. BD-CMR's Apache-2.0 license applies to project code, not the EMIDEC files or third-party assets.

The repository includes the 100 EMIDEC training cases under `examples/mi-research/emidec-dataset-1.0.1`. **The production build currently packages all 100 MRI/mask pairs and their catalog.** A deployed build can therefore serve the files publicly. Review the dataset's current access and reuse terms before publishing or redistributing that build. The app fetches assets into the browser; it does not send the selected images to a clinical system or a separate upload service.

## What is and is not verified

The code validates MRI/mask grid compatibility before showing a selected case. Automated tests check the 100-case catalog, ten highlighted examples, mask-derived EP model path, UI composition, and detector stability. TypeScript checking, the automated suite, and the Vite production build have passed locally; visual testing on real devices remains incomplete. These are **software checks**, not independent scientific, clinical, usability, security, or regulatory validation. No defensible claim of 100% accuracy or superiority to a researcher, clinical team, or award-winning work follows from them.

The app has no hospital identity service, EHR/PACS integration, live monitoring feed, or validated diagnostic and treatment pathway. The role selector changes presentation; it is not server-enforced authorization. Clinical-looking alerts, therapy controls, regeneration plots, and exports in Other workspaces are research simulations. Do not use them for patient management.

## Run and verify locally

Requirements: Node.js `>=22.6.0 <23` and npm `>=10.8.2`.

```bash
npm ci
npm run dev
```

Open `http://localhost:3000`. The install downloads three pinned EP release packages and runs a local `postinstall` patch for the current EP detector. The dataset files must be present at the repository path above for the local catalog and production asset build.

```bash
npm run lint
npm test
npm run build
```

`npm run build` runs MI research-content validation, the Vite build, and a production-bundle check. See the [EP consumer contract](./docs/electrophysiology-consumer.md) for package provenance and the detector patch. A passing command does not authorize clinical use or public dataset distribution.

## Documentation

- [Current implementation and data boundary](./docs/current-implementation.md)
- [Guided user journey](./docs/user-journey.md)
- [Research manuscript draft](./docs/bd-cmr-research-manuscript.md)
- [Documentation index](./docs/README.md)
- [Architecture](./docs/architecture.md)
- [Source attribution and license audit](./docs/source-attribution-audit.md)
- [Deployment](./docs/vercel-deployment.md)
- [Real-world readiness plan](./docs/real-world-readiness-plan.md)
- [Research integrity and scope](./wiki/Research-Integrity-and-Scope.md)
- [Live GitHub Pages research guide](https://aartisr.github.io/biodigital-cmr/)
- [Live GitHub Wiki](https://github.com/aartisr/biodigital-cmr/wiki)

The Pages guide is a concise entry point with prominent links to the [main BD-CMR website](https://bdcmr.ai-aarti.com/). The wiki describes the current EMIDEC journey and its limits. Their sources are in [`pages/`](./pages/index.html) and [`wiki/`](./wiki/Home.md). GitHub Pages deploys from the Pages workflow; the Wiki is a separate Git repository that must be synced when its source changes. See [discoverability and publication notes](./docs/discoverability.md).

Older progress and planning documents preserve implementation history. Use the current implementation guide when an older document describes the viewer as local-only or says EMIDEC is absent from production assets.

## Authorship and reuse

BD-CMR was created by [Aarti S Ravikumar](https://ai-aarti.com). The project code is under [Apache-2.0](./LICENSE); dataset, dependency, and asset rights are separate. The [source audit](./docs/source-attribution-audit.md) records unresolved asset provenance. Please do not contribute identifiable patient data, credentials, or unsupported clinical claims. See [SECURITY.md](./SECURITY.md) for reporting security issues.
