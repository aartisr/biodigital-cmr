# MI Research Knowledge Platform - Implementation Plan

## Status and purpose

**Status:** Phases 0-1 complete; Phase 2 draft preparation is in progress;
Phase 3 has an approved-only library shell, reproducibility demonstration, and
automated registry/page/link checks. Application publication and authoritative
claims remain blocked pending qualified review. No clinical/editorial approval
of MI content is claimed.

Track execution in the [MI research platform progress log](./mi-research-platform-progress.md).

This plan turns seven strategic opportunities into a staged program for making
BD-CMR a useful, trustworthy destination for myocardial-infarction (MI) research:

1. A living, cited MI evidence atlas.
2. A transparent terminology and classification crosswalk.
3. A curated dataset and methods directory.
4. Reproducible research artifacts.
5. A research-question and evidence-gap registry.
6. Visible editorial governance.
7. A strict separation between educational simulation and any future real-data
   research system.

This is a product and research-infrastructure plan, not a claim that BD-CMR is
currently a comprehensive MI reference, clinical resource, or research platform.
The existing MI Spectrum is an authored, simulation-only learning module. Its
scenarios are not a clinical classification engine; its implementation status is
documented in the [MI spectrum progress record](./mi-spectrum-implementation-progress.md).
This plan complements, rather than replaces, the
[MI spectrum implementation plan](./full-mi-spectrum-implementation-plan.md)
and the [real-world readiness plan](./real-world-readiness-plan.md).

## Product goal

Help a learner or researcher move from an MI question to an inspectable set of
definitions, sources, evidence limitations, datasets, methods, and reproducible
artifacts, while making clear what is established, contested, unknown, simulated,
or outside the site's scope.

The destination should earn trust through traceability, careful limits, expert
review, accessibility, and maintenance. Search ranking, a large page count, or
clinical-looking visualizations are not evidence of research quality.

## Non-goals and invariants

- Do not claim diagnostic, prognostic, therapeutic, or patient-specific validity.
- Do not present synthetic scenarios or illustrative model outputs as clinical
  evidence.
- Do not host or accept identifiable patient data, DICOM studies, credentials,
  access tokens, or restricted datasets in the public application or repository.
- Do not reproduce full copyrighted papers, figures, tables, or guideline content
  without permission. Prefer original summaries, citation metadata, and links to
  authorized sources.
- Do not imply that a literature summary is a clinical guideline or a substitute
  for professional judgment.
- Do not label content "peer reviewed" unless it has undergone a defined,
  documented peer-review process.
- Unreviewed working drafts may be prepared, but must remain `DRAFT`, clearly
  labeled, excluded from application rendering, and must not be presented as
  reviewed or authoritative content. The separate `/research` page must import
  only the explicit approved-content registry.
- Do not let a browser feature flag or user-selected persona activate real-data
  processing.
- Keep educational content and synthetic simulation visibly distinct from any
  future institution-governed research environment.

## Audiences and core journeys

| Audience | Core task | Evidence of success |
| --- | --- | --- |
| Student or educator | Understand MI terms, evidence states, and limitations | Can explain definitions without confusing simulation with clinical evidence |
| Clinician or imaging specialist | Inspect a cited topic and its relevant caveats | Can trace each substantive claim to current, appropriate sources |
| Researcher | Find a dataset, method, or open question | Can determine fit, access conditions, limitations, and reproducibility |
| Contributor or reviewer | Propose, review, or correct content | Can follow a transparent, auditable editorial workflow |

## Workstream plan

### 1. Living, cited MI evidence atlas

**Purpose:** Present a navigable map of MI research questions and evidence without
flattening uncertainty or implying completeness.

**Initial scope:** Establish the topic boundaries with qualified reviewers. A
starter atlas may cover MI definitions and classification, mechanisms, diagnosis
and imaging as research topics, reperfusion, complications, and outcomes. This
scope is a proposal for review, not a declaration that these topics are already
covered.

**Required content record:**

- Stable topic and claim identifiers.
- Plain-language claim or question, with scope and date context.
- Source citations and links, including DOI/PMID or another persistent identifier
  when available.
- Evidence type and relevant population, setting, modality, or study design.
- Summary of limitations, uncertainty, conflicting findings, and applicability.
- Named editorial status: draft, under review, approved, superseded, or withdrawn.
- Reviewer role, review date, source-check date, and next review date.
- Version history and correction notes.

**Acceptance criteria:**

- Every published factual medical/research claim has a traceable source or is
  explicitly labeled as a question, hypothesis, or editorial interpretation.
- Pages distinguish source findings from BD-CMR synthesis.
- Limitations and conflicting evidence are discoverable from the claim itself,
  not hidden in a site-wide disclaimer.
- Superseded pages retain a visible history and point to the current version.

### 2. Terminology and classification crosswalk

**Purpose:** Help readers navigate overlapping MI terminology and classification
systems while preserving the context and version of each term.

**Required content record:**

- Preferred label, synonyms, definition, source authority, and source version/date.
- Relationship to other terms: equivalent, narrower, broader, related, disputed,
  or not interchangeable.
- Scope conditions, known ambiguity, and examples reviewed by domain experts.
- Mapping status and rationale; never silently convert a legacy label into a
  current classification.

**Acceptance criteria:**

- Each definition has a source and version.
- Every crosswalk entry states whether the mapping is exact or approximate.
- Ambiguous, historical, and disputed terms remain visibly qualified.
- The crosswalk is content-reviewed independently from the existing synthetic MI
  scenario taxonomy.

### 3. Dataset and methods directory

**Purpose:** Make relevant research resources discoverable without copying data
into BD-CMR or suggesting that a dataset is fit for every question.

**Dataset records should include:**

- Dataset name, steward, canonical source URL, and documentation link.
- Cohort/population, setting, date range, modality, and available variables at a
  level supported by the source documentation.
- Inclusion/exclusion criteria, known representation limits, and documented
  quality caveats.
- Access pathway, approval requirements, license/terms, citation instructions,
  and whether data are public, controlled, or unavailable.
- Explicit status of whether BD-CMR has independently inspected or validated
  anything; default to "catalog entry only."

**Methods records should include:**

- Method name and research purpose.
- Source publication or maintained project, software/license, version, and
  operating assumptions.
- Required inputs, output types, validation evidence, known limitations, and
  reproducibility instructions.

**Acceptance criteria:**

- Every entry links to its authoritative steward or source.
- Rights, access, and governance fields are required before publication.
- No dataset payload, patient record, or non-public identifier is stored in this
  public site.
- A directory entry is not worded as an endorsement or validation by BD-CMR.

### 4. Reproducible research artifacts

**Purpose:** Let others inspect and, when permitted, reproduce computational
examples and analyses rather than relying on screenshots or unexplained figures.

**Artifact types may include:** synthetic demonstrations, educational notebooks,
analysis scripts, figures generated from public data, and documented methods.
Each artifact must identify which category it belongs to.

**Required artifact metadata:**

- Purpose, author/contributors, version, release date, and citation.
- Source code or method description, dependency/environment lock, and execution
  instructions.
- Input description, provenance, access conditions, and checksums where suitable.
- Expected outputs and validation/check procedure.
- Limitations, known nondeterminism, and whether the artifact was reproduced in a
  clean environment.
- Clear warning when a workflow is illustrative or uses synthetic inputs.

**Implementation approach:** Start with version-controlled, text-based artifacts
and deterministic synthetic fixtures. Choose notebook or execution infrastructure
only after security, maintainability, and contributor needs are reviewed. Do not
add an execution service that accepts arbitrary user code or private data as a
shortcut to reproducibility.

**Acceptance criteria:**

- Each published runnable artifact has a documented environment and a successful
  clean reproduction record, or clearly states why reproduction is blocked.
- Outputs link to exact code and input versions.
- Synthetic data are labeled and cannot be mistaken for clinical observations.
- Any public-data analysis observes that dataset's license and access conditions.

### 5. Research-question and evidence-gap registry

**Purpose:** Turn unresolved questions into explicit, reviewable research
opportunities rather than vague claims that "more research is needed."

**Question record:**

- Stable identifier, concise question, rationale, and topic links.
- Population/context and key concepts relevant to the question; use a structured
  framework such as PICO only when it fits the question.
- Current evidence summary, known disagreements, and date last reviewed.
- What evidence or method could help answer it, with feasibility and limitations.
- Data/resource links, equity and representation considerations, and dependencies.
- Status: proposed, under evidence review, active collaboration, addressed in
  part, or retired; include a change note when status changes.

**Acceptance criteria:**

- The registry separates evidence-backed gaps from community suggestions and
  hypotheses.
- No open question is presented as an implied diagnosis, treatment directive, or
  unverified fact.
- Each entry has a review owner and next review date.
- Contributors can suggest an edit without directly publishing it.

### 6. Editorial governance

**Purpose:** Make authorship, review, conflict management, corrections, and
maintenance visible and credible.

**Governance deliverables:**

- A named editorial owner and role definitions for clinical/domain review,
  research-methods review, data stewardship, accessibility, and community input.
- Reviewer qualification and conflict-of-interest disclosure requirements.
- A documented review checklist for claims, citations, terminology, datasets,
  methods, accessibility, privacy, and simulation boundaries.
- A contribution path with draft, review, revision, approval, publication, and
  correction states.
- Public content history, reviewer roles, publication/update dates, and correction
  log. Do not publish personal contact details without consent.
- Escalation and withdrawal procedure for inaccurate, outdated, unsafe, or
  improperly licensed material.
- A content ownership and succession plan so updates do not depend on one person.

**Editorial rule:** Reviewer participation is not a substitute for institutional
approval, formal peer review, or regulatory review. State exactly what review
occurred and by whom/which role.

**Acceptance criteria:**

- No clinical or scientific reference content is published without the required
  review role(s) signing off.
- Every page displays status and last-reviewed date.
- A reader can report an error and see whether it is open, corrected, or rejected
  with rationale.
- Conflicts, licensing concerns, and withdrawals are handled under the documented
  process.

### 7. Separate education/simulation from real-data research

**Purpose:** Preserve the safety boundary while enabling responsible future
research collaboration.

**Track A - public education and simulation:**

- Continue to use authored synthetic cases and explicitly illustrative outputs.
- Keep simulation labels, scenario provenance, limitations, and watermarks.
- Do not collect or transmit PHI, DICOM, credentials, or restricted research data.
- Keep role selection as presentation only, never authorization.

**Track B - future institution-governed research (not enabled by this plan):**

- Separate product/runtime, hosting boundary, identity, authorization, data stores,
  operational ownership, and release process from Track A.
- Requires a defined protocol and intended use, institutional data governance,
  required ethics/privacy/security/legal review, agreements, and validation before
  any real-data work.
- Use approved server-side access and audit controls; never use the public static
  site as a clinical-data gateway.
- Establish explicit criteria for whether research findings may be communicated
  publicly and how limitations are represented.

**Acceptance criteria:**

- Automated checks and release review confirm the public build has no real-data
  adapter enabled and no secret-bearing configuration.
- Public pages clearly distinguish synthetic examples, curated references, and
  any separately governed research.
- A future Track B proposal cannot be activated by frontend configuration alone.

## Delivery sequence and gates

Phases are capability gates, not calendar promises. Dates should be committed only
after reviewer availability, content ownership, and engineering capacity are
confirmed.

### Phase 0 - charter and scope

1. Name the accountable product/editorial owner and define reviewer roles.
2. Confirm audiences, initial MI topic boundaries, non-goals, and publication
   claims.
3. Adopt citation, licensing, privacy, correction, and review policies.
4. Decide how content will be versioned and maintained within the existing
   repository/application.

**Exit gate:** Named owners accept the charter; initial scope and review policy are
approved. No content expansion before this gate.

### Phase 1 - content model and evidence workflow

1. Define typed/documented schemas for claims, sources, terms, datasets, methods,
   research questions, reviewers, and revisions.
2. Define stable IDs, status transitions, source-quality metadata, and link
   validation.
3. Create templates and a review checklist; seed no unsupported claims.
4. Decide how to render content accessibly and how to flag stale material.

**Exit gate:** A sample record can be drafted, reviewed, published, superseded, and
corrected with complete provenance and visible history.

### Phase 2 - reviewed pilot content

Draft preparation may proceed before qualified reviewers are recruited, provided
that drafts remain clearly labeled and unpublished by the application. Review and
approval remain mandatory before public content is rendered or described as
authoritative.

1. Select one bounded MI topic and its terminology/classification relationships.
2. Build the first evidence-atlas page and source list with qualified review.
3. Add a small curated dataset/methods slice, including access and rights data.
4. Add a small set of explicit research questions tied to reviewed evidence gaps.

**Exit gate:** Reviewers can trace claims to sources, and a user test confirms
readers distinguish evidence from synthesis, debate, unknowns, and simulation.

### Phase 3 - reproducibility and public experience

1. Publish one synthetic or otherwise permitted reproducible artifact end to end.
2. Add information architecture, topic navigation, search/filter, citation display,
   version history, and accessible pages. The initial renderer must remain
   separate from the simulation and show no draft content.
3. Add generated integrity checks for links, required metadata, and prohibited
   sensitive-data patterns where practical.
4. Preserve separation from the existing MI Spectrum simulation; link between
   them only with explicit labels and context.

**Exit gate:** Clean-environment reproduction and accessibility/content checks
pass; no unreviewed content or clinical data enters the release.

### Phase 4 - governance and controlled public pilot

1. Publish editorial roles, review policy, conflicts, correction process, and
   review dates.
2. Test the journeys with learners, researchers, and domain reviewers.
3. Correct comprehension, discoverability, accessibility, licensing, and
   maintenance problems before broad promotion.
4. Establish recurring source review and ownership coverage.

**Exit gate:** Every live content area has an owner, review cadence, and correction
route; reviewers accept the public scope and its limitations.

### Phase 5 - expand by evidence and capacity

Expand topics, datasets, methods, and artifacts only when review and maintenance
capacity exists. Prioritize user-identified research needs and quality of evidence
over breadth. Reassess the charter and safety boundary before any new data type,
external integration, or patient-specific capability.

## Cross-cutting quality gates

Before any public release:

- All substantive medical/research claims have traceable sources or explicit
  question/hypothesis labels.
- Source metadata, licensing/access conditions, owner, status, and review date are
  complete.
- Clinical/domain content has the review required by the editorial policy.
- Simulation and evidence content cannot be confused in navigation, labels, or
  exports.
- No PHI, DICOM payload, credentials, or restricted data are present.
- Content is keyboard accessible, screen-reader understandable, responsive, and
  comprehensible without relying on color alone.
- Links, citations, schema validation, and applicable tests pass.
- Release notes state what changed, what was reviewed, and what remains unverified.

## Success measures

Use quality and task outcomes rather than vanity metrics:

- **Traceability:** proportion of substantive claims with complete source metadata.
- **Currency:** proportion of pages within their stated review interval; overdue
  pages are visibly flagged or unpublished.
- **Reproducibility:** proportion of runnable public artifacts reproduced in the
  documented environment.
- **Comprehension:** users can distinguish evidence, interpretation, debate,
  unknowns, and simulation in moderated tasks.
- **Research utility:** users can find a relevant source, dataset/method, or
  research gap and assess its applicability.
- **Governance:** correction reports are acknowledged and resolved under the
  published process; conflicts and licensing questions are recorded.
- **Equity and accessibility:** representative users can complete core journeys;
  identified barriers have owners and remediation status.

Set numeric targets only after the pilot establishes a defensible baseline and
reviewers agree on thresholds. Do not convert these measures into claims of
clinical validity.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Content appears authoritative but is incomplete or stale | Page-level citations, review dates, scope labels, ownership, expiry/flagging |
| Conflicting evidence is oversimplified | Preserve disagreement, study context, limitations, and source links |
| Dataset catalog is mistaken for endorsement | State "catalog only" unless separately assessed; show access and limitations |
| Reproducibility examples are treated as clinical tools | Use synthetic/permitted data, explicit labels, and no diagnostic claims |
| Content scope exceeds review capacity | Gate expansion on named owners and maintenance capacity |
| Copyright or access rights are unclear | Publish metadata and links only until rights are confirmed |
| Public and governed data systems become entangled | Separate runtimes, identities, storage, release gates, and operational owners |
| "Nobel standard" becomes a marketing claim | Treat scientific recognition as external and unknowable; measure rigor and usefulness |

## Definition of done for the initiative

The initiative is ready to call a dependable MI research destination only when:

1. The seven workstreams have shipped their acceptance criteria or have an explicit,
   reviewed deferred status.
2. The public evidence atlas and crosswalk are source-linked, versioned, maintained,
   and covered by editorial governance.
3. Dataset/method entries disclose access, rights, limitations, and whether they
   were assessed by BD-CMR.
4. At least one public computational artifact has a successful, documented
   reproduction path.
5. Research questions and corrections have an owned, reviewable lifecycle.
6. Education/simulation and any separately governed real-data research are
   unambiguously distinct.
7. User evaluation demonstrates that intended audiences can find, interpret, and
   challenge the material without mistaking it for clinical advice.

Completion does not establish clinical readiness, medical-device authorization,
scientific consensus, or the validity of any biological hypothesis.
