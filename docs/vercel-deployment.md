# Vercel Deployment

## Release boundary

This deployment publishes a static, research-only frontend. A successful Vercel build verifies packaging and browser delivery; it does not establish clinical validity, security authorization, privacy compliance, or medical-device readiness.

## Preconditions

- Node 22.x (`package.json` declares `>=22.6.0 <23`; `.nvmrc` records the local 22.6.0 baseline)
- `package-lock.json` committed with `package.json`
- The project `.npmrc` points third-party installs at the corporate JFrog mirror. The three first-party EP packages are versioned tarballs under `vendor/`; no registry publish or electro-physiology checkout is needed at build time.
- Set `JFROG_NPM_TOKEN` as a Vercel build secret with read-only access to `tenant-compass-npm-vir`. The value is not placed in Git or a browser-visible `VITE_*` variable. A build without this token stops before installing dependencies.
- No secrets in browser-visible `VITE_*` variables. This frontend contains simulated/research-only data and is not a clinical data-processing service.

## Deploy

1. Import the repository into Vercel.
2. Keep the repository root as the project root.
3. Vercel reads `vercel.json`. Its install command verifies the vendored EP tarball hashes, writes a temporary npm user configuration from `JFROG_NPM_TOKEN`, runs `npm ci` against JFrog, then deletes that temporary file.
4. The static Vite bundle is published from `dist`.

The SPA rewrite in `vercel.json` serves `index.html` for direct visits to client-side paths.

This repository builds from its own checkout. The EP version and source commit are recorded in [`vendor/manifest.json`](../vendor/manifest.json). Update EP separately, then intentionally replace the pinned tarballs and lockfile here. See the [EP consumer contract](electrophysiology-consumer.md).

## Pre-deploy check

```bash
npm ci
npm run verify:ep-vendor
npm run lint
npm test
npm run build
```

## Responsive QA matrix

Verify at 320px, 375px, 768px, 1024px, and 1440px widths; test portrait and landscape on mobile. Confirm that header controls wrap, modals scroll within the visual viewport, 3D controls remain usable, and the full-screen 2D callout does not obscure the main anatomy.

## Production caveat

This Vercel deployment is appropriate for the current static research/demo frontend. Do not connect production PHI, DICOM, or diagnostic workflows until an approved backend, identity controls, audit logging, security review, clinical validation, and regulatory authorization are in place.

## Project credit

Created by [Aarti S Ravikumar](https://ai-aarti.com), student at [Pioneer Charter School of Science II (PCSS II)](https://saugus.pioneercss.org).
