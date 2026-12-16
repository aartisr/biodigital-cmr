# MI Research Editorial Policy - Working Draft

**Status:** Proposed operating policy; not formally adopted and not a substitute
for institutional, ethics, legal, regulatory, or journal review.  
**Scope:** Research and education content authored for the BD-CMR MI research
library. The simulation product and any future real-data research system remain
separately governed.

## Publication rule

Only records with `APPROVED` status, complete required review metadata, and a
valid source/revision history may be selected for the public library. A draft,
under-review item, failed validation, or missing reviewer role is not displayed
as approved. Software checks do not replace expert review.

The current public research library intentionally contains no entries. Draft
records under `content/mi-research/drafts/` are not imported by the public entry
point. Do not mark draft content approved to make it appear in the UI.

## Review roles

- **Editorial owner:** verifies scope, source metadata, attribution, limitations,
  status, version history, and maintenance date.
- **Clinical/domain reviewer:** evaluates clinical terminology and domain
  interpretation within the reviewer’s documented qualifications.
- **Research-methods reviewer:** evaluates research design, evidence summaries,
  methods, and stated inference boundaries.
- **Data steward:** verifies dataset provenance, access controls, permitted use,
  documentation, and privacy/governance caveats.
- **Accessibility reviewer:** checks content structure, interaction, language,
  and assistive-technology usability.
- **Community reviewer:** contributes lived-experience and community context
  where relevant and with appropriate consent and safeguards.

Required roles vary by record type and are enforced in the content validator.
Reviewers should document relevant qualifications and conflicts. Public credit
is opt-in. The project must not invent reviewer identities, credentials, or
approval records.

## Review and revision lifecycle

1. Author a source-linked record in `DRAFT`; state scope, uncertainty, limitations,
   access/licensing conditions, and ownership.
2. Run `npm run validate:mi-research`; resolve schema and reference errors.
3. Request the required qualified reviews and record each decision, role,
   conflict disclosure, date, and concise rationale.
4. Address requested changes; create a sequential immutable revision snapshot.
5. Approve only after all required roles have approved and the editorial owner
   confirms publication metadata and review dates.
6. Publish through the approved-content registry only. Retain prior revisions
   and make superseded or withdrawn status visible.
7. Re-review by the recorded due date, and when a source changes, a correction is
   reported, or new evidence could change the entry.

An approval is specific to the reviewed record version; it is not blanket
endorsement of BD-CMR, its simulations, or future revisions.

## Corrections, disputes, and withdrawal

- A correction report should identify the entry/version, the issue, supporting
  evidence, and any urgency or potential harm. Do not include PHI, credentials,
  restricted data, or sensitive personal information.
- The editorial owner records intake and triage, determines whether temporary
  withdrawal or a visible warning is needed, and assigns qualified review.
- Material changes return to review; approved content is not silently edited.
- The decision, rationale, changed version, review roles, and dates are retained
  in the record history. A rejected correction should receive a concise,
  evidence-based rationale where a response channel exists.
- For a suspected vulnerability, follow the private reporting instructions in
  [`SECURITY.md`](../SECURITY.md), not a public issue. For other privacy or legal
  concerns, contact the project owner privately through a confirmed direct
  channel; do not include PHI or restricted data in a report.

No response-time commitment or staffed review service is currently promised.
The project owner must establish and publish an operational correction channel
and backup owner before a controlled public pilot.

## Content and data boundaries

- Cite authoritative, versioned sources; link rather than reproduce copyrighted
  text, figures, or tables without permission.
- Separate source findings from editorial synthesis, hypotheses, and questions.
- State when an entry is a catalog listing only; do not imply dataset access,
  validation, suitability, or endorsement.
- Do not publish patient-level data, PHI, DICOM, credentials, restricted data,
  or content that could enable re-identification.
- Keep synthetic examples labeled as synthetic and separate from evidence
  summaries. The public site is not a clinical system or a real-data gateway.
- State what review actually occurred. Do not call an item peer-reviewed unless
  it underwent a defined peer-review process.

## Current governance gaps

- No qualified clinical/domain, research-methods, data-stewardship, accessibility,
  or community review panel is currently recorded.
- No maintenance backup, recurring review capacity, or operational correction
  channel has been established.
- This draft policy has not been formally adopted or tested with contributors
  and users.

These gaps block an authoritative or controlled public content pilot. They do
not block draft-only content modeling or software work that keeps the publication
gate closed.
