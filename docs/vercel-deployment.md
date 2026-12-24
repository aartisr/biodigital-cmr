# Vercel Deployment

## Release boundary

This deployment publishes a static, research-only frontend. A successful Vercel build verifies packaging and browser delivery; it does not establish clinical validity, security authorization, privacy compliance, or medical-device readiness.

**Current checkout boundary (2026-12-23):** the default interface browses all 100 EMIDEC training cases, and `vitePlugins/emidecLocalDatasetPlugin.ts` emits a catalog and MRI/mask files for all 100 into `dist`. A deployment of that build makes the assets host-accessible. Do not describe it as synthetic-only or local-only. Confirm the proposed distribution meets [EMIDEC's current access and noncommercial terms](https://emidec.com/dataset) before publishing. See [current implementation](./current-implementation.md).

## Preconditions

- Node 22.x (`package.json` declares `>=22.6.0 <23`; `.nvmrc` records the local 22.6.0 baseline)
- `package-lock.json` committed with `package.json`
- The project `.npmrc` points third-party installs at public npm. The three first-party EP packages install from versioned, public GitHub release tarballs; no registry publish or electro-physiology source checkout is needed at build time.
- No package-registry secret is needed. Keep all other secrets out of browser-visible `VITE_*` variables.
- No secrets in browser-visible `VITE_*` variables. The frontend contains public research source files alongside simulations; it is not a clinical data-processing service.

## Deploy

1. Import the repository into Vercel.
2. Keep the repository root as the project root.
3. Vercel reads `vercel.json` and runs `npm ci --replace-registry-host=never` against public npm and the pinned GitHub release URLs. The flag prevents a machine-level npm configuration from redirecting GitHub URLs to a registry. The build's `prebuild` script then verifies EP release URLs, versions, and integrity values.
4. The static Vite bundle is published from `dist`.

The SPA rewrite in `vercel.json` serves `index.html` for direct visits to client-side paths.

The build output includes `/emidec-cases.json` and `/emidec/cases/...` assets. The hosted browser fetches selected assets directly. Fourteen cases in this checkout fail the app's MRI/mask spatial-grid check and are presented as record-only.

This repository builds from its own checkout. The EP version and source commit are recorded in [the release manifest](ep-release-manifest.json). Update EP separately, then intentionally update the pinned release URLs and lockfile here. See the [EP consumer contract](electrophysiology-consumer.md).

## Pre-deploy check

```bash
npm ci
npm run verify:ep-release
npm run lint
npm test
npm run build
```

Also inspect `dist/emidec-cases.json` and the emitted case assets, verify source attribution and intended distribution, and check that case selectors, 2D/3D twin heart, EP mapping, MRI, and Other workspaces remain correctly labeled. A source-license review is a release prerequisite; a passing build cannot replace it.

## Responsive QA matrix

Verify at 320px, 375px, 768px, 1024px, and 1440px widths; test portrait and landscape on mobile. Confirm that header controls wrap, modals scroll within the visual viewport, 3D controls remain usable, and the full-screen 2D callout does not obscure the main anatomy.

## Production caveat

This Vercel deployment is appropriate for the current static research/demo frontend. Do not connect production PHI, DICOM, or diagnostic workflows until an approved backend, identity controls, audit logging, security review, clinical validation, and regulatory authorization are in place.

## Project credit

Created by [Aarti S Ravikumar](https://ai-aarti.com), student at [Pioneer Charter School of Science II (PCSS II)](https://saugus.pioneercss.org).
