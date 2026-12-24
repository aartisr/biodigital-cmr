# Architecture and Engineering

[Live prototype](https://bdcmr.ai-aarti.com) · [[Home]] · [Creator: Aarti S Ravikumar](https://ai-aarti.com)

## Design approach

BD-CMR separates source-data handling, presentation, deterministic domain logic, transport boundaries, and typed contracts. This makes assumptions inspectable and reduces the chance that a UI convenience becomes an implicit clinical claim.

```text
React research interface and guided case journey
├── compact 100-case catalog and on-demand MRI/mask loading
├── generic 2D/3D heart and mask-derived EP substrate adapter
├── feature components and accessible UI primitives
├── hooks for state and side-effect coordination
├── deterministic domain services and safe adapters
├── typed contracts for cross-feature boundaries
└── tests for safety, provenance, and presentation constraints
```

## Engineering commitments

- TypeScript contracts for domain boundaries.
- A source-first case browser and explicit record-only state for incompatible MRI/mask grids.
- Lazy-loaded optional workspaces and overlays.
- Separate EP package consumption; optional QSRE demonstrations do not feed that solver.
- Fail-closed external-data and clinical-research gateway adapters.
- CI for typechecking, tests, production build, dependency audit, and SBOM generation.
- Security headers and dependency-update automation.
- Generated crawlable public guides, sitemap, and AI-readable navigation alongside the interactive application.

## Performance

The compact case catalog supports search without loading all MRI volumes. A selected volume loads on demand. The most computationally intensive Three.js and chart dependencies are isolated from the core application bundle. Performance and device testing remain ongoing work.

Explore the [live prototype](https://bdcmr.ai-aarti.com) for the current public research experience.
