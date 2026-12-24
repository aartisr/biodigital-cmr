# Validation, Safety, and Quality

[Live prototype](https://bdcmr.ai-aarti.com) · [[Home]] · [Creator: Aarti S Ravikumar](https://ai-aarti.com)

## What is verified in code

The automated suite protects catalog and mask parsing, the case journey, MRI/mask compatibility checks, model adapters, deterministic scenario behavior, provenance contracts, safety boundaries, and simulation-export labeling. Passing tests establishes implementation behavior, not biological accuracy.

The public CI pipeline runs type checking, the test suite, a production build, a production dependency audit, and creates a CycloneDX SBOM artifact.

## What remains to be validated

Automated tests cannot establish that supplied labels are error-free, MRI/mask grids are anatomically registered, EP outputs match a person's physiology, QSRE improves research decisions, or that the app has clinical accuracy, therapeutic efficacy, privacy compliance, or regulatory authorization.

Before a governed clinical-research release, BD-CMR requires representative-user research, multi-site technical validation, independent reference standards, security review, privacy/data-governance approval, and a defined intended-use assessment.

## Responsible release standard

A successful build is necessary but insufficient. Every material feature must disclose its provenance, assumptions, limitations, verification evidence, and remaining dependencies. Learn more in the [live application](https://bdcmr.ai-aarti.com) and the project’s public documentation.
