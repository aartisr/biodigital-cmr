# BD-CMR user journey

BD-CMR should be understandable before it is impressive. Every user starts with
the same short path; role-specific workspaces add depth only after orientation.

## The four-step journey

| Step | User question | Primary destination | What the user should leave knowing |
| --- | --- | --- | --- |
| 1. Orient | What is this? | Overview | This is a browser-based research prototype using synthetic, illustrative state. |
| 2. Explore | What is happening in the scenario? | Monitoring | The displayed signals are modeled values, not acquired telemetry. |
| 3. Inspect | Why did the model show this? | Imaging, QSRE, or Math Defense | Inputs, assumptions, provenance, and evidence gaps are visible. |
| 4. Review | What can I take away? | Review | Artifacts are for research discussion and reproducibility, not diagnosis or treatment. |

## Role-specific entry points

- Attending cardiologist: orient → monitoring → review → optional therapy context.
- Cardiac electrophysiologist: orient → monitoring → QSRE → review.
- Biomedical systems engineer: orient → monitoring → integration → review.
- Clinical auditor: orient → review → model assumptions.
- ICU nurse / bedside coordinator: orient → monitoring → review.
- Cardiac imaging reviewer: orient → imaging → provenance review → review.
- Research coordinator: orient → MI spectrum → model assumptions → review.
- Integration administrator: orient → monitoring → integration → review.

## Interface rules

1. Show one primary next action at each step.
2. Keep advanced controls inside named workspaces or menus.
3. Use plain-language labels before technical names.
4. Label generated values as modeled, simulated, scenario, or illustrative.
5. Never require a user to understand every workspace to complete the first task.
