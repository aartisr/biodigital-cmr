# Synthetic descriptive-summary reproducibility demo

**Artifact type:** Synthetic software demonstration.  
**Data status:** Entirely fabricated generic values. No MI, physiology, patient,
or clinical variables are represented.  
**Purpose:** Demonstrate deterministic input validation, a simple descriptive
calculation, input hashing, and expected-output verification.

## Reproduce

Use the repository's supported Node.js version (see `package.json`):

```sh
npm run reproduce:mi-research-demo
```

The command writes a deterministic JSON report to stdout. Verify the result
against the committed output:

```sh
npm run verify:mi-research-demo
```

The analysis sorts the two generic group labels lexically, computes the
arithmetic mean for each, and reports the second mean minus the first. The
fixture values have no scientific interpretation. There is no random sampling,
external data, network access, or third-party analysis package.

## Boundaries

This artifact is not an MI analysis, an evidence summary, a validated method, or
a claim about any dataset or population. Its numerical output must not be
interpreted clinically or used to make research or care decisions. It is not
loaded by either web application entry point.
