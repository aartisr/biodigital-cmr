# MI Research Content Model and Review Workflow

## Status

Phase 1 contracts are complete; an initial approved-only research-library
renderer and registry validation are now implemented. These contracts support
content integrity and review tracking; they do not establish clinical validity or
qualify any content for publication. Draft metadata exists, but the public
registry contains no approved or application-published content.

## Source of truth

- Typed structured records use the contracts in
  [`src/types/miResearch.ts`](../src/types/miResearch.ts).
- Registry consistency checks live in
  [`validateMiResearchRegistry`](../src/services/miResearch/validateMiResearchRegistry.ts).
- The build validates draft/published record states before bundling and checks
  that draft source and entry IDs are absent from production HTML/JavaScript
  afterward (`npm run validate:mi-research` and
  `npm run validate:mi-research:bundle`).
- Human-readable drafts and future topic pages belong under
  [`content/mi-research/`](../content/mi-research/).
- The public page at `/research` imports only
  [`publishedMiResearchRegistry`](../src/config/miResearch/publishedRegistry.ts).
  Working drafts under `content/mi-research/drafts/` are not imported by either
  application entry point.
- `selectPublicMiResearchContent` validates the registry and returns only
  `APPROVED` entries, approved revision snapshots with all required role
  approvals, and their referenced sources;
  [`MiResearchLibraryPage`](../src/components/research/MiResearchLibraryPage.tsx)
  displays integrity failures rather than rendering entries from an invalid
  registry. Reviewer names in version history are displayed only when the
  reviewer has explicitly consented to public credit.
- `parseMiResearchRegistry` checks unknown runtime objects against the complete
  record shape and then applies registry integrity rules.
  `parseMiResearchRegistryJson` also converts malformed JSON into explicit
  validation issues. The application still imports its authored TypeScript
  registry; no external JSON ingestion route is enabled.
- Current templates are in
  [`content/mi-research/templates/`](../content/mi-research/templates/).
- Tests use explicitly fictional fixtures and are not research content.

Each structured record and Markdown page must share a stable identifier and be
reviewed as one content unit before publication. The current renderer handles
approved structured entries only; it does not render draft Markdown pages.

## Record families

| Record | Purpose | Important required metadata |
| --- | --- | --- |
| Source | Traceable publication, guideline, methods paper, or dataset documentation | Citation, canonical HTTPS URL, access status, terms, verification date |
| Claim | Factual statement, synthesis, hypothesis, or question | Scope, source references where required, uncertainty, limitations |
| Term | Versioned definition and crosswalk relationships | Authority/version, mapping relationship, rationale, supporting sources |
| Dataset | Discoverable resource; catalog entry only by default | Steward, population/setting, access requirements, license/terms, limitations |
| Method | Discoverable method/tool | Purpose, version, license, inputs/outputs, reported validation and limits |
| Research question | Proposed or reviewed evidence gap | Rationale, evidence summary, status, data/method needs, representation concerns |
| Reviewer and review | Qualified role, decision, and conflict disclosure | Role, qualification, target record, decision, date, conflict state |
| Revision | Immutable change history | Record ID, sequential version, change summary, linked review records |

Stable IDs use a kind prefix and lower-case hyphenated slug, for example
`claim-example-topic`. Production content must use IDs that remain stable when
titles or page paths change.

## Review lifecycle

Allowed editorial transitions:

```text
DRAFT → IN_REVIEW → APPROVED → SUPERSEDED
  ↓        ↓           ↓            ↓
WITHDRAWN  DRAFT       IN_REVIEW    WITHDRAWN
           ↓           ↓
        WITHDRAWN   WITHDRAWN
```

`WITHDRAWN` is terminal. A correction does not overwrite history: re-enter review
with a new sequential revision, then approve it. Preserve the prior revision
snapshot and record a change summary. The newest approved revision is current;
earlier snapshots remain inspectable as historical versions.

Minimum role requirements before approval:

| Record kind | Required approved review roles |
| --- | --- |
| Claim, term, question | Clinical/domain, research methods, editorial owner |
| Dataset | Data stewardship, research methods, editorial owner |
| Method | Clinical/domain, research methods, editorial owner |

Reviewers must be active, qualified for the role assigned to them, and have a
recorded conflict disclosure. Pending conflict disclosure cannot approve a record.
Public attribution is opt-in. The current content owner is the project owner;
maintenance backup remains unassigned. No qualified reviewer identities have been
confirmed, so all actual content must remain unpublished until the required review
roles are recruited and decisions are recorded.

## Validation behavior and limits

`validateMiResearchRegistry` currently checks:

- Stable identifier format and uniqueness across record collections.
- Required metadata, ISO dates, HTTPS source URLs, and known source references.
- Owner, reviewer, review-role, target, revision, and term-mapping relationships.
- Required approval roles, review dates, active reviewer state, and conflict status.
- Revision source references, review metadata, complete sequential history chains,
  and current-approved-snapshot consistency.
- Whether an approved record has passed its explicit next-review date.
- Draft Markdown-to-record one-to-one mapping through the required ID marker.

URL checks validate syntax and HTTPS only; they do not fetch websites, verify a
citation's accuracy, assess evidence quality, or establish that a source is still
available. Those checks require human review. The runtime parser validates record
structure and references, not scientific correctness. The site does not parse
Markdown frontmatter or accept user-submitted content.

## Accessible rendering and stale-content policy

The initial renderer provides semantic page and entry headings, keyboard-operable
search and type filters, source links, limitations, and explicit review status.
It is a shell only while the published registry is empty. Continue to require:

- Use semantic headings in order, descriptive link text, and real table headers.
- Show record status, source links, scope, limitations, and last-reviewed date in
  the page, not only in metadata or tooltips.
- Do not use color alone to communicate evidence or review state.
- Keep claims and supporting sources adjacent and keyboard/screen-reader
  accessible.
- Flag an approved record as overdue when `nextReviewAt` is before the current
  date. The page labels overdue entries; it does not silently hide, rewrite, or
  automatically downgrade them. The content owner must review and record the
  disposition.

## Templates

The Markdown templates are intentionally blank and do not contain MI facts.
Structured fields remain authoritative for status, stable IDs, source IDs, review
roles, and revisions. The page template provides a readable writing prompt; it is
not a substitute for validating the structured record.

## Phase 1 implementation checklist

- [x] Define typed record contracts for sources, claims, terms, datasets, methods,
  questions, reviewers, reviews, and revisions.
- [x] Define stable IDs, review statuses, required approval roles, and transitions.
- [x] Validate dates, source URL syntax, and cross-record links.
- [x] Add blank authoring templates and the reviewer checklist/policy.
- [x] Implement the separate, approved-only public research-library shell.
- [x] Define accessible rendering and overdue-review behavior.
- [x] Demonstrate draft, review, approval, correction, and sequential revision
  history at the contract level and render approved, role-reviewed snapshots
  with consent-aware reviewer attribution.
- [x] Run type-check and focused contract tests; resolve any failures.

## Remaining work

- Add a reviewed authoring/import workflow only after its storage format and
  access-control requirements are approved. Current content remains checked-in
  TypeScript and Markdown; no public editing or JSON ingestion route exists.
- Run outbound source-link checks in the scheduled/manual workflow. HTTP 404/410
  and HTTPS-to-HTTP redirects fail the job; restricted, rate-limited, or
  unreachable hosts are reported as indeterminate and require human follow-up.
- Establish qualified reviewer and maintenance ownership before adding approved
  entries. No UI or software check can substitute for those people and decisions.
