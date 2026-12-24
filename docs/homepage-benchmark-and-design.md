# Homepage redesign: five-site benchmark and design decisions

**Status:** Implemented in the local checkout on 2026-12-23. Visual browser testing and representative-user testing remain open. These five sites are relevant analogues, not a quantified ranking of the world's best websites. Their current public pages were reviewed for how they present imaging, research data, modeling, and first actions.

| Site reviewed | What the public page does well | What BD-CMR applies | Boundary |
| --- | --- | --- | --- |
| [Heartflow](https://www.heartflow.com/) | A short headline and a visual process connect source CT imaging with a model and a decision journey. | A concise MRI-to-model story with one prominent guided-example action. | Heartflow describes a clinical product with its own evidence and intended use. BD-CMR cannot borrow those claims. |
| [EMIDEC](https://emidec.com/) and its [dataset page](https://emidec.com/dataset) | Explains the source cohort, tasks, citation, access rules, and mask classes. | Name EMIDEC and the 100 training cases immediately; link to the dataset and terms near the bottom of the homepage. | The source data are real, but the app's electrical activity is simulated. |
| [Cardiac Atlas Project](https://www.cardiacatlas.org/) | Organizes imaging resources into recognizable dataset cards and explicitly notes that access rules differ by contributor. | Offer a direct route to all cases and make record-only compatibility visible after entry. | BD-CMR uses EMIDEC, not CAP data or CAP's model outputs. |
| [3D Slicer](https://slicer.org/) | States what the software does in plain terms and offers concrete examples before advanced tool inventories. | Preview source MRI, schematic heart, and electrical model without showing the full workspace menu on the homepage. | BD-CMR is a focused web prototype, not a general imaging workstation. |
| [HuBMAP Data Portal](https://portal.hubmapconsortium.org/) | Leads with a clear research purpose, a data-exploration action, and visible data-use guidance. | Keep one primary guided action, a secondary route to the complete catalog, and a short evidence/limits section. | HuBMAP's scale, data types, and policies do not apply to EMIDEC. |

## The homepage promise

**“A real heart MRI. An electrical question.”** The page promises an exploration path, not a prediction. The supporting copy defines the exact sequence: source MRI and supplied mask → schematic 2D/3D heart → electrical simulation. A labeled concept diagram makes the source/model transition visible before any WebGL view loads. It expressly says it is not a patient image or clinical result.

The primary action starts with compatible EMIDEC Case P069, an example with infarct and no-reflow annotations in the current catalog. The secondary action opens the 100-case browser without preselecting a case. Both lead into the same five-step journey. The example is chosen for educational contrast, not because it is representative or clinically important.

## Usability and ethical design rules

- Put the intended next action in view on desktop and mobile. Both actions remain keyboard accessible and at least 48 pixels tall.
- Do not use motion, flashing diagnostics, a fabricated scan, or a generated electrogram as the homepage's persuasive device.
- Label every visual level: **real source data**, **schematic translation**, and **simulated model**. Use words as well as colors.
- Keep the 100-case count tied to EMIDEC training records. Explain inside the journey that some MRI/mask pairs cannot be combined in this app.
- Keep the data source and terms one click away. Do not describe the page as a medical device or claim measured EP, patient-specific anatomy, clinical prediction, or treatment benefit.
- Let the homepage be fast: the concept diagram is text and CSS; the heavy MRI and WebGL views remain on demand.

## Evaluation required before superlatives

A homepage can be designed to invite exploration, but “best in the world,” “10/10,” and viral reach are outcomes requiring evidence. Run a moderated first-impression study with new imaging, EP, and general research users. Ask what the site does, which outputs are real, and which button they would choose. Then measure successful starts, progression to the MRI, completion of the five-step journey, source/model misunderstanding, return visits, and share intent. Pair those findings with mobile, keyboard, screen-reader, and performance testing. The key safety metric is whether anyone mistakes a simulated electrical result for a patient measurement.
