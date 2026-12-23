# Consuming electro-physiology in BD-CMR

## Current contract

BD-CMR installs three compiled npm package archives directly from the public GitHub release `v0.1.0`. Exact asset URLs and SHA-512 integrity values are pinned in `package.json` and `package-lock.json`; [the release manifest](ep-release-manifest.json) records the source commit and SHA-256 hashes. No package is published to npm, and BD-CMR does not clone or import the upstream source repository.

| EP package | BD-CMR use |
| --- | --- |
| `@aartisr/ep-core` | EP engine and research API, including the telemetry synthesizer. `src/services/ep/index.ts` and `src/services/telemetry/electrophysiologySim.ts` are compatibility exports. |
| `@aartisr/ep-react` | Lazily loaded EP mapping workspace and Micro-ECG canvas. Package CSS loads alongside the component. `src/components/ep/index.ts` is a compatibility export. |
| `@aartisr/research-theme` | Transitive theme styles for the EP workspace; the host passes `theme="night"` to match its current shell. |

`src/features/dashboard/epPatientAdapter.ts` passes only the seven fields needed by the EP package. The `EP_MAPPING` registry ID, persona permissions, lazy loading and BD-CMR `SimulationBoundaryNotice` stay in the host. The monitoring canvas receives the existing structural `cellular` and `pacing` inputs. The copied EP engine, UI and separate research CLI implementation have been removed from BD-CMR; the GitHub release archives are its only EP implementation dependency.

## Independent release and update

Electro-physiology can change and deploy on its own. BD-CMR remains on the pinned `v0.1.0` assets until an intentional update. To upgrade, verify the new tagged release, update the three asset URLs and [release manifest](ep-release-manifest.json), regenerate the lockfile, and run the BD-CMR consumer gates. Do not replace release assets with a Git branch or sibling source path. The previous package and lockfile revisions remain the rollback path.

## Install and deployment boundary

Local and Vercel `npm ci` use public npm for third-party dependencies and download the EP packages from GitHub's tagged release assets. The assets are public; no package-registry or GitHub token is required. `prebuild` checks the release URLs, versions, and lockfile integrity values. A clean checkout now requires GitHub release access during installation but still has no source-repository build dependency.

## Verification and open work

- The previously vendored archives were byte-identical to the three published `v0.1.0` release assets. The install now resolves directly to those URLs and checks their SHA-512 integrity through npm.
- BD-CMR TypeScript checks, 147 automated tests, and the production Vite build passed after the consumer cutover.
- A browser review of EP mapping and monitoring remains needed for WebGL fallback, keyboard operation, theme consistency and patient adapter display.
- The root public API preserves EP exports through thin compatibility barrels. Downstream consumers should import from the standalone package for new work.
