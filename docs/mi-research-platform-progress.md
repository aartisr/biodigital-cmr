# MI Research Knowledge Platform - Progress

> Historical implementation record, last updated 2026-12-15. Statements below that EMIDEC is local-only or absent from the production bundle no longer describe this checkout. The [current implementation guide](./current-implementation.md) supersedes them: the app exposes ten selected EMIDEC cases and the Vite build emits all 100 training MRI/mask pairs.

## Status

**Current phase:** Phase 3 - reproducibility and public experience  
**Overall status:** Phases 0-1 complete; Phase 2 has draft-only records; Phase 3 has an approved-only library, deterministic synthetic software demo, and an integrated research workspace connecting the local-only EMIDEC 2D/3D viewer to an optional count-only schematic projection to the app heart, with fail-closed registry/page/revision/source-link checks; Phase 4 policy is a draft. Publication and human-validation gates remain blocked.  
**Phase 0 gate:** Met for accountable ownership, pilot scope, reviewer-role
requirements, and in-repository content workflow.  
**Phase 1 gate:** Met at the contract level. The public renderer reads a separate,
empty approved-content registry; it does not render draft content.  
**Last updated:** 2026-12-15

This log records implementation evidence and blockers for the
[MI research platform plan](./mi-research-platform-plan.md). A proposed policy,
planned review, or passing software test is not evidence of clinical review,
research validation, or institutional approval.

## Phase tracker

| Phase | Status | Exit evidence |
| --- | --- | --- |
| 0. Charter and scope | Complete | Owner, reviewer-role requirements, pilot scope, and in-repository workflow recorded |
| 1. Content model and evidence workflow | Complete at contract level | Typed records, validation, templates, lifecycle tests, and documented rendering/staleness rules |
| 2. Reviewed pilot content | Draft-only; publication blocked | A bounded topic, evidence page, source list, resource slice, and research questions pass qualified review |
| 3. Reproducibility and public experience | Partially implemented | A permitted artifact reproduces cleanly; public experience and integrity checks pass with human accessibility review |
| 4. Governance and controlled public pilot | Policy draft only; not adopted | Policies, user evaluation, owners, review cadence, and operational correction path are established |
| 5. Expand by evidence and capacity | Not started | Expansion is approved based on user need and available review/maintenance capacity |

## Phase 0 - charter and scope

### Completed

- Converted the seven strategic workstreams into the staged
  [implementation plan](./mi-research-platform-plan.md).
- Defined the research-only purpose, non-goals, safety invariants, proposed
  audiences, acceptance criteria, release gates, and success measures.
- Linked the plan and this progress log from the documentation indexes.

### Phase 0 decisions recorded

- **Accountable owner:** Project owner will lead product/editorial coordination.
- **Maintenance backup:** Not assigned; establish succession coverage before
  relying on the platform as a maintained reference.
- **Pilot scope:** MI terminology and classification.
- **Review policy:** Clinical/domain, research-methods, and editorial-owner
  approval are required for claim/term/question publication. Dataset and method
  records additionally require data-stewardship or domain/methods review as
  specified in the content model.
- **Reviewer availability:** Qualified reviewers have not yet been recruited.
  Scientific content must remain unpublished until the required reviews are
  completed.
- **Content workflow:** Reviewed Markdown and structured metadata committed in
  this repository. At Phase 0, no content renderer was enabled; Phase 3 has since
  added a separate approved-only library shell with no published content.

### Phase 1 delivered

- Added typed contracts for sources, claims, terms, datasets, methods, research
  questions, reviewers, reviews, and immutable revision snapshots.
- Added stable-ID, source-URL/date, required-metadata, role, provenance, reference,
  revision-sequence, approval, and review-due validation.
- Added lifecycle transition rules and tests for draft, review, approval,
  correction, revision history, missing sources, and missing review roles.
- Added blank claim, term, dataset, method, and question templates.
- Documented the content lifecycle, rendering boundary, and overdue-review
  behavior in the [content model](./mi-research-content-model.md); a minimal
  approved-only renderer was added in Phase 3.

### Phase 2 draft preparation and publication gate

The user authorized continuing without qualified reviewers for now. Drafts are
allowed but must remain explicitly unreviewed, `DRAFT`, and excluded from
application rendering. No qualified reviewer identities or approvals have been
invented. Recruit reviewers with relevant clinical/domain and research-methods
qualifications, and a data steward for dataset entries before any content is
approved or published.

Source discovery found an important scope update: the joint **Fifth Universal
Definition of Myocardial Infarction (2026)** is published, so the pilot must
compare it with the Fourth (2018) edition rather than treating 2018 as current.
See the [working draft](../content/mi-research/drafts/terminology-classification-2026.md)
and [structured draft registry](../content/mi-research/drafts/registry.ts). This
does not migrate or validate the existing MI simulation taxonomy.

### Phase 2 delivered so far

- Added source metadata for the 2026 Fifth and 2018 Fourth UDMI.
- Added five source-grounded term paraphrases as `DRAFT` records with no review
  records.
- Added a MIMIC-IV v3.1 catalog candidate with credentialed-access caveats, a
  RECORD reporting-guideline candidate, and two explicitly proposed research
  questions. Sources were checked against the official PhysioNet record, PLOS
  article, and RECORD project site; this is source discovery, not content review.
- All ten draft records remain `DRAFT` with no review records. BD-CMR has not
  accessed MIMIC-IV, inspected patient-level data, or assessed dataset fit.
- No MI content has been approved or application-published.

### Phase 3 delivered so far

- Added a separate `/research` Vite/Vercel page, isolated from the simulator
  entry point, with clear research-only and non-clinical-use context.
- Added a distinct `/research-imaging.html` research entry point. It scans
  `examples/mi-research/emidec-dataset-1.0.1` through a loopback-only Vite
  dev/preview endpoint, with no folder picker or upload. Only the selected
  case's NIfTI image and mask are read. The 2D view overlays infarct/no-reflow
  labels on the matching source slice; the 3D view reconstructs the
  label-volume surfaces using the NIfTI affine. The loader rejects unsupported
  labels, mismatched dimensions/transforms, truncated volumes, unsupported time
  series, and oversized inputs rather than registering or resampling them. The
  dataset is not bundled into the production build; a hosted static build needs
  an authorized data service.
- Added an opt-in handoff from the local viewer to the existing application
  heart. A coarse AHA-style summary is estimated from NIfTI orientation,
  per-slice myocardium centers, and relative slice position, then projected as a
  segment bullseye in 2D and schematic surface patches on the procedural heart
  in 3D. Patch footprints do not represent mask geometry or lesion size. Only
  the 17 segment label counts cross through one-tab `sessionStorage`; the raw
  MRI, mask, filename, and editable case label do not. The handoff is consumed
  and removed on app load.
- This segment projection is explicitly experimental and unreviewed. It does
  not use or enable the separate clinical/review-gated phenotype mapper, and it
  must not be interpreted as image registration, validated AHA assignments,
  coronary territory, or UDMI MI type. The app-heart mode hides the simulation's
  generic scar, nanogrid, patient identifiers, telemetry, and regeneration
  timeline to reduce conflation.
- Documented EMIDEC's current registration, attribution, CC BY-NC-SA 4.0, and
  non-commercial research conditions in the viewer. The supported labels show
  anatomy and annotation masks; they do not infer UDMI MI types or make clinical
  claims. The page is `noindex` and separate from the synthetic application.
- Added a separate, intentionally empty published-content registry and a
  selector that validates the registry and returns only `APPROVED` records and
  their referenced sources. Invalid registry state is reported and no entries
  render.
- Added the initial accessible rendering shell for approved records: type labels,
  search/filter, provenance links, limitations, review dates, and an overdue
  review indicator. Approved version snapshots are shown only when the snapshot
  and its required role approvals are approved; reviewer names appear only with
  explicit public-credit consent. The empty state explicitly says drafts are not
  loaded.
- Added a deterministic synthetic descriptive-statistics demonstration with
  strict fixture validation, an input hash, committed expected output, and a
  reproduction check. A one-click browser demo now shares its calculation code
  with the CLI and displays the generic group summaries, input hash, and full
  machine-readable report. It uses fabricated generic values only and makes no
  MI, patient, physiological, or clinical claim; it is software reproducibility
  evidence, not a reproducible MI analysis.
- Added `npm run validate:mi-research` and made `npm run build` run it before
  Vite. A post-build check also fails if draft source or entry IDs appear in
  production HTML/JavaScript. These checks validate publication boundaries, not
  medical content.
- Added runtime parsing for unknown/JSON registry input. Malformed structures and
  invalid JSON return explicit validation issues instead of reaching the public
  selector as assumed-valid typed data; draft records remain filtered after
  parsing.
- Added required structured-ID markers to each draft page and extended the
  registry validator to check one-to-one page/record mapping. Added a separate
  scheduled/manual source-link workflow on `main`; it fails for confirmed 404/410
  or HTTPS downgrade, while blocked/rate-limited/network-failed requests are
  explicitly reported as indeterminate.
- Strengthened revision integrity checks to reject orphaned, duplicated, gapped,
  or misaligned revision chains and approved entries without a matching approved
  snapshot for the current version.
- The research route has `noindex` metadata while it contains no reviewed
  entries. No reproducible MI/scientific analysis, clean-environment reproduction
  run, or human accessibility evaluation has been completed.

### Phase 4 work in progress

- Added a proposed editorial policy covering review roles, conflicts, revision
  history, corrections, withdrawals, licensing, data boundaries, and current
  governance gaps.
- The policy has not been formally adopted. Qualified reviewers, a maintenance
  backup, an operational correction channel, user evaluation, and review cadence
  remain unresolved; the controlled public-pilot gate is not met.

## Implementation notes and evidence

- The existing MI Spectrum is synthetic and simulation-only. This initiative must
  not convert its authored scenarios into clinical evidence or a clinical
  classifier.
- The public application must continue to reject PHI, DICOM, credentials, and
  restricted datasets. The real-data research track remains separately governed
  and out of scope for the public site.
- Documentation changes were checked with `git diff --check`; application tests
  are not a substitute for clinical content review.
- `npm run lint` passed.
- `npm test` passed: 113 tests, 0 failures, including approved-only rendering,
  invalid-registry failure, draft exclusion, citations, and overdue state.
- `npm run lint` and `npm run build` passed after adding the separate viewer.
  The application still reports the existing large-chunk warning; the research
  viewer uses the repository's narrow Three.js runtime exports.
- `npm run validate:mi-research` passed: 10 draft entries, 0 published entries.
- `npm run check:mi-research-links` passed for five unique source URLs; all
  returned HTTP 200 in the current run.
- `npm run build` passed with both `index.html` and `research.html` outputs; the
  post-build gate confirmed 15 draft source/entry IDs are absent from production
  HTML/JavaScript. The 3D viewer still emits the repository's existing >500 kB
  chunk warning.
- The research page served successfully from the local production preview and
  its accessibility snapshot showed both the expected empty reviewed-content
  state and the separate synthetic-demo action. Browser interaction reproduced
  six observations, means of 2 and 6, difference 4, and the same SHA-256 as the
  committed CLI output.
- The new local CMR viewer loaded in the production preview. A browser smoke test
  using a generated NIfTI fixture verified exact-basename case pairing, 2D slice
  display, infarct/no-reflow mask counts, and the 3D renderer. This fixture was
  for software verification only; no actual EMIDEC case was used in project
  validation.
- A second generated-fixture browser check verified the optional schematic
  handoff end-to-end: approximate segments were summarized, only the compact
  summary crossed into the app, the modal opened, and both its 2D bullseye and
  3D segment patches rendered with the research-only disclaimer. The browser check used
  three synthetic infarct voxels and one synthetic no-reflow voxel; it is not
  evidence of performance on real EMIDEC cases.
- The synthetic demo reproduces its committed expected report, and focused
  publication/history tests verify draft and inadequately reviewed snapshots
  stay out of public history and reviewer identities remain private without
  consent.
- Runtime parser tests verify valid JSON, malformed JSON, incorrect record
  shapes, and fail-closed public selection. The app still imports its authored
  TypeScript registry; no external JSON ingestion or editing endpoint is enabled.
- Draft-page mapping tests pass. The source-link script reports HTTP reachability
  only; it does not verify citation accuracy, article contents, rights, or
  evidence quality.
- The controlled source-link check reached all five unique current canonical
  source URLs successfully (HTTP 200); no links were broken or indeterminate in
  this run. This is a point-in-time network result, not a guarantee of continued
  availability.
- `git diff --check` passed.
- Focused projection tests cover orientation requirements, basal/mid/apical/apex
  binning, count integrity, one-tab handoff consumption, and surface placements.
- `npm test` passed after the schematic handoff work: 118 tests, 0 failures.
- `npm run lint` passed, and `npm run build` passed with the draft-content bundle
  gate intact (15 draft source/entry identifiers absent). The pre-existing
  >500 kB WebGL renderer chunk warning remains.

## Research experience integration

- Added Research to the main workspace navigation for every demo persona and to
  the Overview starting-point cards without granting new capabilities.
- Joined the approved-only library and local EMIDEC imaging lab in one workspace
  with a Discover → Inspect → Project sequence. Both panels remain mounted when
  switching tabs so a locally selected case is retained during the journey.
- Styled the research content to match the app's dark workspace shell. The
  legacy `/research.html` and `/research-imaging.html` entry points now route
  directly to the matching integrated tab.
- Kept reviewer gates, local-only file handling, and the unreviewed,
  unregistered schematic projection boundaries unchanged.
- Interaction research drew on publicly documented workflow patterns from
  [OHIF](https://ohif.org/), dataset access and provenance practices from
  [PhysioNet](https://physionet.org/), and source/citation presentation from
  [Radiopaedia](https://radiopaedia.org/); no site content or branding was copied.
- Validation passed: `npm run lint`; all 120 tests; `npm run build` including
  the approved-content and draft-bundle gates; and `git diff --check`.
- Browser smoke checks confirmed the Overview card opens Research, both
  research tabs render, the legacy HTML entry points reach the correct tabs,
  and the synthetic demo reproduces its six-observation output. No actual
  EMIDEC case was used.

## Change log

| Date | Update |
| --- | --- |
| 2026-12-15 | Started Phase 0; added this progress log and recorded outstanding ownership, reviewer, scope, and content-workflow decisions. |
| 2026-12-15 | Closed Phase 0 from user-confirmed decisions; implemented Phase 1 contracts, validation, templates, and focused tests. |
| 2026-12-15 | User authorized draft-only work without qualified reviewers. Started Phase 2 with source-checked, unpublished terminology drafts; discovered the 2026 Fifth UDMI and revised the pilot to include version-aware comparison. |
| 2026-12-15 | Type-check, 6 focused tests, production build, and whitespace check passed; confirmed draft content is not in the production bundle. |
| 2026-12-15 | Added draft dataset/method candidates and research questions, a separate approved-only research-library page, registry build validation, and an editorial-policy draft. Full tests/build pass; publication remains blocked pending qualified human review and governance. |
| 2026-12-15 | Added a source-linked draft evidence-atlas claim and synthetic reproducibility demo; added approved-only, consent-aware version-history rendering and focused tests. Type-check, all 107 tests, output verification, production build, draft-bundle gate, and whitespace check pass. |
| 2026-12-15 | Added Markdown-page/structured-record integrity validation, complete revision-chain checks, a scheduled/manual main-branch source-link check, and a runtime JSON registry parser; the five current source URLs returned HTTP 200. |
| 2026-12-15 | Added an isolated, local-only EMIDEC NIfTI case viewer with multi-case pairing, 2D annotation overlays, affine-aware 3D label surfaces, grid/label validation, and license disclosures. Type-check, all 113 tests, production build, and a generated-fixture browser smoke test pass; real EMIDEC data were not downloaded or bundled. |
| 2026-12-15 | Added an explicitly unreviewed, count-only EMIDEC-to-app-heart schematic handoff with coarse AHA-style segment bins. Synthetic-fixture browser validation showed the 2D bullseye and 3D markers; type-check, all 118 tests, production build, and draft-bundle gate pass. No actual EMIDEC case was used for this validation, and the clinical phenotype-to-surface review gate remains unchanged. |
| 2026-12-15 | Enlarged the app-heart 3D projection from point markers to schematic segment patches, clarified that patch footprints are not mask geometry or lesion size, and fit the 2D bullseye to its canvas. Type-check, all 118 tests, production build and research gates, whitespace checks, and synthetic-payload browser validation pass; no actual EMIDEC case was used. |
| 2026-12-15 | Integrated the research library and local imaging lab into the main app journey, added legacy deep links and an Overview entry, and preserved loaded local case state across research tabs. Type-check, all 120 tests, production build gates, and browser smoke checks pass; no real EMIDEC case was used. |
| 2026-12-15 | Replaced the user folder picker with automatic case discovery from the repository via a loopback-only Vite dev/preview endpoint. The case list reads filenames/metadata for indexing and serves only the selected MRI/mask locally; no dataset files are added to the production bundle. |

