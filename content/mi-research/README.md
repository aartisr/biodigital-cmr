# MI Research Content Area

This directory is the version-controlled home for structured MI research
metadata and authored Markdown pages. It currently contains unreviewed
terminology, dataset/method catalog candidates, and proposed research questions.
It contains no approved or application-published research content. Draft files
may be visible to repository readers; they are not private notes.

## Authoring boundary

- Define structured records using the contracts in
  [`src/types/miResearch.ts`](../../src/types/miResearch.ts).
- Validate cross-references and review metadata with
  [`validateMiResearchRegistry`](../../src/services/miResearch/validateMiResearchRegistry.ts).
- Use the templates in [`templates/`](./templates/) for human-readable page drafts.
- Do not mark content `APPROVED` until required reviewers have approved it and
  conflicts, source provenance, limitations, and next-review date are recorded.
- A draft in this directory is not automatically rendered or published by the
  application.
- Keep all entries in `DRAFT` state until their required reviewers have completed
  and recorded review.
- Never add PHI, DICOM data, credentials, restricted dataset payloads, or
  copyrighted full-text material.

Structured records and Markdown pages must share stable identifiers and be
reviewed together before publication. Each draft page must include exactly one
`<!-- mi-research-record-ids: id-one,id-two -->` marker listing its structured
entry IDs. `npm run validate:mi-research` verifies that every draft entry maps
to exactly one draft page and that no page points to a missing or non-draft
record. The public research-library app reads only
the separate approved-content registry under `src/config/miResearch/`; never
import this draft registry into an application entry point.

See the [terminology draft](./drafts/terminology-classification-2026.md) and
[evidence atlas outline](./drafts/evidence-atlas-2026.md) and
[catalog and questions draft](./drafts/catalog-and-questions-2026.md). All are
unreviewed and excluded from the application.
