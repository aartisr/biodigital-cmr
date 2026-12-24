# Consuming electro-physiology in BD-CMR

## Current contract

BD-CMR installs three compiled npm package archives directly from the public GitHub release `v0.1.0`. Exact asset URLs and SHA-512 integrity values are pinned in `package.json` and `package-lock.json`; [the release manifest](ep-release-manifest.json) records the source commit and SHA-256 hashes. No package is published to npm, and BD-CMR does not clone or import the upstream source repository.

| EP package | BD-CMR use |
| --- | --- |
| `@aartisr/ep-core` | EP engine and research API, including the telemetry synthesizer. `src/services/ep/index.ts` and `src/services/telemetry/electrophysiologySim.ts` are compatibility exports. |
| `@aartisr/ep-react` | Lazily loaded EP mapping workspace and Micro-ECG canvas. Package CSS loads alongside the component. `src/components/ep/index.ts` is a compatibility export. |
| `@aartisr/research-theme` | Transitive theme styles for the EP workspace; the host passes `theme="night"` to match its current shell. |

The default app browses all 100 EMIDEC training cases. `src/config/emidecEpCases.ts` retains ten highlighted examples, while one shared case selection drives the record, 2D/3D twin heart, source MRI, EP mapping, and legacy simulation workspaces. `src/features/dashboard/EpMappingWorkspace.tsx` loads the selected case's matching source MRI, segmentation mask, and case text record through the EMIDEC catalog. It validates image/mask alignment, projects the mask to a count-only schematic AHA-17 summary, and supplies an `EMIDEC_MASK` substrate to the EP package. The underlying electrical travel, pacing, rotor analysis, and IEGMs remain modeled. The ten highlighted examples include two normal-group cases and eight with varied infarct and no-reflow annotations. The legacy telemetry and treatment screens are reachable as labeled simulations linked to the selected EMIDEC case; their generated values are not source measurements. `src/features/dashboard/epPatientAdapter.ts` remains a compatibility adapter for legacy imports and tests. The GitHub release archives remain the EP implementation dependency.

EMIDEC is a real, anonymized research dataset, but neither its expert-reviewed masks nor this schematic adapter can be guaranteed 100% accurate. See the [official source, access requirements, and noncommercial scientific-research terms](https://emidec.com/dataset). The highlighted ten are research examples rather than a representative or clinically validated EP cohort.
P069 is the default because its mask includes substantial infarct and no-reflow labels. P022 was excluded after the app's image/mask spatial-transform check failed; P019 provides a valid, extensive-infarct replacement. The curated-case test checks both source volumes with the same grid validator used by the browser.

The production build currently emits MRI and mask assets for all 100 EMIDEC training cases, and this EP selector lists all 100, disabling the 14 pairs that fail the app's spatial-grid check. See the [current implementation and distribution boundary](./current-implementation.md) before publishing a build.

Until a new EP release includes detector stability, `postinstall` applies [`scripts/stabilize-ep-detector.mjs`](../scripts/stabilize-ep-detector.mjs) to the installed `@aartisr/ep-react` 0.1.0 bundle. It requires consecutive samples before reporting a transient phase singularity, retains that observed finding for the run, and keeps the current rotor count updated. Reset or substrate changes clear the finding. The script checks the package version and exact code anchors so a package update cannot silently retain an incompatible patch. Remove the patch after upgrading to a release with equivalent behavior.

## Independent release and update

Electro-physiology can change and deploy on its own. BD-CMR remains on the pinned `v0.1.0` assets until an intentional update. To upgrade, verify the new tagged release, update the three asset URLs and [release manifest](ep-release-manifest.json), regenerate the lockfile, and run the BD-CMR consumer gates. Do not replace release assets with a Git branch or sibling source path. The previous package and lockfile revisions remain the rollback path.

## Install and deployment boundary

Local and Vercel `npm ci` use public npm for third-party dependencies and download the EP packages from GitHub's tagged release assets. The assets are public; no package-registry or GitHub token is required. `prebuild` checks the release URLs, versions, and lockfile integrity values. A clean checkout now requires GitHub release access during installation but still has no source-repository build dependency.

## Verification and open work

- The previously vendored archives were byte-identical to the three published `v0.1.0` release assets. The install now resolves directly to those URLs and checks their SHA-512 integrity through npm.
- BD-CMR TypeScript checks, automated tests, and the production Vite build passed after the consumer cutover and the EMIDEC case integration.
- A browser review of EP mapping and monitoring remains needed for WebGL fallback, keyboard operation, theme consistency and patient adapter display.
- The root public API preserves EP exports through thin compatibility barrels. Downstream consumers should import from the standalone package for new work.
