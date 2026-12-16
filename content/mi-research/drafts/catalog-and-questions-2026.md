# MI Research Resources and Questions - Working Draft

> **DRAFT - UNREVIEWED - NOT PUBLISHED BY THE APPLICATION**
>
> These are catalog candidates and proposed research questions, not dataset
> endorsements, evidence findings, clinical guidance, or claims of suitability.
> BD-CMR has not accessed MIMIC-IV or analyzed patient-level data.

<!-- mi-research-record-ids: dataset-mimiciv-v3-1-candidate,method-record-statement-candidate,question-udmi-versioned-crosswalk,question-mimiciv-mi-data-coverage -->

## Dataset candidate: MIMIC-IV, version 3.1

The official PhysioNet record identifies MIMIC-IV version 3.1 and describes
credentialed access. The structured registry records the source version and
access boundary, but does not claim that the dataset contains all variables
needed for any particular myocardial-infarction (MI) question.

- **Steward:** PhysioNet
- **Access:** Credentialed; follow current training and data-use agreement terms.
- **BD-CMR status:** Catalog candidate only. No download, inspection, validation,
  cohort construction, or analysis has occurred.
- **Safety:** No dataset payload, patient-level information, credentials, or
  derived data belong in this repository or the public application.
- **Review needed:** A qualified data steward and research-methods reviewer must
  verify the current version documentation, access terms, and question-specific
  coverage before any publication.

Source: Johnson A, Bulgarelli L, Pollard T, et al. *MIMIC-IV (version 3.1).*
PhysioNet. 2024. [doi:10.13026/kpb9-mt58](https://doi.org/10.13026/kpb9-mt58) |
[Versioned PhysioNet record](https://physionet.org/content/mimiciv/3.1/).

## Methods resource candidate: RECORD Statement

The RECORD Statement is an extension to STROBE that provides reporting
recommendations for observational studies using routinely collected health data.
It is a reporting guideline, not an analytical method, a dataset-quality
assessment, or a clinical guideline. Its inclusion here does not imply
endorsement or that it is the correct reporting standard for a future project.

Source: Benchimol EI, Smeeth L, Guttmann A, et al. *The RECORD Statement.* PLoS
Med. 2015;12(10):e1001885.
[doi:10.1371/journal.pmed.1001885](https://doi.org/10.1371/journal.pmed.1001885) |
[Article and stated license](https://journals.plos.org/plosmedicine/article?id=10.1371/journal.pmed.1001885).

## Proposed research questions

1. **Versioned definitions:** Which term definitions, criteria, and scope
   statements changed between the Fourth and Fifth Universal Definitions of MI?
   No term-by-term comparison has been completed.
2. **Dataset fit:** For a clearly scoped MI research question, which outcomes,
   diagnoses, and relevant data elements are represented in MIMIC-IV v3.1 and
   comparable stewarded datasets? BD-CMR has not accessed or inspected MIMIC-IV;
   coverage and suitability are unknown.

These are proposed questions, not established evidence gaps. They require a
specific protocol, review of complete source documentation, qualified clinical
or domain expertise where appropriate, and research-methods review.

## Publication boundary

All corresponding structured records in [`registry.ts`](./registry.ts) remain
`DRAFT` with no review records. They are excluded from the separate public
research-library bundle. Source discovery and software validation do not
constitute scientific, clinical, data-stewardship, or legal approval.
