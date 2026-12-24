# BD-CMR user journey

The first visit follows one case from source evidence to a bounded research interpretation. The interface uses a visible five-step sequence, a previous-step control, and one next action above the case content. A reader does not have to choose among the older dashboard workspaces to complete the path.

| Step | Reader's question | Screen | Next action | Evidence boundary |
| --- | --- | --- | --- | --- |
| 1. Choose | Which case should I study? | Searchable 100-case catalog and source record | Inspect the MRI | Source case text and mask counts; the ten examples are illustrative |
| 2. Inspect | What was actually imaged and annotated? | Source MRI, 2D overlay, 3D mask surface | See the twin heart | Supplied image and expert-reviewed mask, with no independent diagnostic adjudication |
| 3. Translate | How can I view the labels spatially? | 2D/3D twin heart | Explore electrical activity | Count-based mask projection on generic anatomy, not patient reconstruction |
| 4. Probe | What does the model do under pacing? | EP mapping | Interpret the evidence | Simulated propagation, rotor heuristic, and virtual signals |
| 5. Interpret | What can I honestly conclude? | Source/model/open-question recap | Explore another case | No measured EP behavior, treatment response, or patient outcome |

An MRI-ready case is required for steps 2–5. Record-only cases remain searchable and readable, with an explanation of why combined visualization is unavailable. The selected case persists across steps. A visible step map allows a researcher to revisit earlier evidence; later steps unlock one at a time after a compatible source case has loaded. Older monitoring, treatment, regeneration, mathematical, review, and integration workspaces are available under **Optional tools and navigation** and are labeled as simulations.

After step 5, two named optional branches open directly with the selected case still visible: **QSRE model explorer** and **Advanced math and assumptions**. QSRE uses the EMIDEC ID and source age, sex, and supplied EF, plus a mask-burden scenario projection through the legacy simulation bridge. Its telemetry, treatment, material parameters, and resulting charts are generated examples. The math page explains generic equations, sensitivity examples, implementation limits, and validation needs; it is not a fit to that case's MRI. Both branches provide a return to the guided case. They do not add steps to the five-step evidence journey.

The homepage offers a prominent guided example and a secondary route to browse all cases. It previews the same five steps, so the next screen does not introduce a new numbering scheme. The design is based on [W3C guidance to make each step clear](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o1p04-clear-steps/), [Nielsen Norman Group's task-sequence analysis](https://www.nngroup.com/articles/feature-checklists-are-not-enough/), and [Our World in Data's work on contextual controls and source visibility](https://ourworldindata.org/redesigning-our-interactive-data-visualizations). This is a design rationale, not a measured usability result. See the [research manuscript](bd-cmr-research-manuscript.md) for the scientific story and a validation plan.
