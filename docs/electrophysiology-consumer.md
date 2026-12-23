# Consuming electro-physiology in BD-CMR

## Current contract

BD-CMR consumes the three first-party package tarballs from formal release `v0.1.0`, pinned under `vendor/` by filename and SHA-256 hash. The release source commit is recorded in the vendor manifest. No package is published to a registry. A BD-CMR checkout can install and build without a sibling checkout, symlink, Git submodule or network access to the upstream project.

| EP package | BD-CMR use |
| --- | --- |
| `@aartisr/ep-core` | EP engine and research API, including the telemetry synthesizer. `src/services/ep/index.ts` and `src/services/telemetry/electrophysiologySim.ts` are compatibility exports. |
| `@aartisr/ep-react` | Lazily loaded EP mapping workspace and Micro-ECG canvas. Package CSS loads alongside the component. `src/components/ep/index.ts` is a compatibility export. |
| `@aartisr/research-theme` | Transitive theme styles for the EP workspace; the host passes `theme="night"` to match its current shell. |

`src/features/dashboard/epPatientAdapter.ts` passes only the seven fields needed by the EP package. The `EP_MAPPING` registry ID, persona permissions, lazy loading and BD-CMR `SimulationBoundaryNotice` stay in the host. The monitoring canvas receives the existing structural `cellular` and `pacing` inputs. The copied EP engine, UI and separate research CLI implementation have been removed from BD-CMR; the package archives are its only EP implementation dependency.

## Independent release and update

Electro-physiology can change and deploy on its own. BD-CMR remains on its pinned release tarballs until an intentional update. To upgrade, verify the new tagged release and hashes, copy its archives as described in [`vendor/README.md`](../vendor/README.md), refresh the lockfile via corporate JFrog, and run the BD-CMR consumer gates. Do not replace the tarballs with a path to a sibling repository. The previous release tarballs and lockfile remain the rollback path.

## Install and deployment boundary

Local `npm ci` uses `.npmrc` to route third-party package reads through `tenant-compass-npm-vir`. The clean install for this cutover fetched only from `centraluhg.jfrog.io` and the checked-in first-party tarballs. Vercel needs a read-only `JFROG_NPM_TOKEN` build secret; `scripts/install-corporate-deps.mjs` creates a temporary user npm configuration, runs `npm ci`, and deletes it. No token is checked into Git. The Vercel build has been compiled locally, but a live Vercel install/deployment has not been observed with that secret.

## Verification and open work

- The EP tarballs match formal release `v0.1.0` byte for byte and pass the local manifest and lockfile checks.
- BD-CMR TypeScript checks, 147 automated tests, and the production Vite build passed after the consumer cutover.
- A browser review of EP mapping and monitoring remains needed for WebGL fallback, keyboard operation, theme consistency and patient adapter display.
- The root public API preserves EP exports through thin compatibility barrels. Downstream consumers should import from the standalone package for new work.
