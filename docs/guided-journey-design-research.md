# Guided research journey: design study and implementation plan

**Status:** Five-step journey implemented in the local checkout; representative-user and visual-browser validation pending. **Purpose:** Make the repository's strongest idea graspable in one sitting without suggesting that a simulated wave is a recorded patient signal.

## The story spine

**A real MRI provides a source observation. A mask adds an expert annotation. A schematic heart translates those labels. An EP engine poses a mechanistic question. The final view asks what the evidence can actually support.** This progression is the site's organizing principle. It is also the structure of the [research manuscript](bd-cmr-research-manuscript.md). The user's case ID stays visible and shared across views.

## Research from strong public interfaces

| Source | Observed design practice | BD-CMR decision |
| --- | --- | --- |
| [W3C, Make Each Step Clear](https://www.w3.org/WAI/WCAG2/supplemental/patterns/o1p04-clear-steps/) | Show location, progress, and previous/future steps so people can reorient after interruption. | Persistent numbered five-step map, current-step label, previous control, and one next action. |
| [Our World in Data, Grapher redesign](https://ourworldindata.org/redesigning-our-interactive-data-visualizations) | Put controls relevant to the current view near the visualization; make source attribution prominent; move additional settings behind a clear entry. | Start with the MRI source, defer EP controls to EP, put advanced filters in “More filters,” and keep source/model copy nearby. |
| [HHMI BioInteractive, CSI Wildlife](https://media.hhmi.org/biointeractive/click/elephants/dna/about.html) | Use authentic research cases and break a complex investigation into manageable questions that gain complexity. | One EMIDEC case is followed through five questions; each stage adds a single abstraction. |
| [Nielsen Norman Group, task sequence](https://www.nngroup.com/articles/feature-checklists-are-not-enough/) | Feature completeness does not create a coherent task flow; steps that follow each other should appear together. | The principal path is no longer a row of equal-priority workspace tabs. |
| [Nielsen Norman Group, complex applications](https://www.nngroup.com/articles/complex-application-design/) | A guided sequence can coexist with flexible return paths for experts. | Earlier steps remain revisitable; additional simulation workspaces have a named optional entry. |

These are design precedents, not evidence that the new BD-CMR journey is more usable. No comparative review of every leading medical website or formal user test was performed.

## Experience blueprint

| Screen | Opening line | Primary action | Required feedback |
| --- | --- | --- | --- |
| Homepage | Trace a real MRI case through an explicit model question. | Explore the cases | Five-step preview; source versus simulation statement |
| 1. Choose | Which source record will we study? | Next: inspect the MRI | 100-case search, compatibility label, selected case record |
| 2. Inspect | What does the image and annotation actually show? | Next: see the twin heart | Source MRI and supplied labels; no clinical interpretation claim |
| 3. Translate | How do the labels appear on a schematic heart? | Next: explore electrical activity | 2D/3D generic anatomy; mask-derived markers |
| 4. Probe | What happens in the electrical model? | Next: interpret the evidence | Pacing and wavefront simulation; stable detector display |
| 5. Interpret | Which outputs are observed and which are simulated? | Explore another case | Three-column source, model, open-questions synthesis |

The design deliberately ends in an interpretation step rather than an endless simulation. It gives the reader a way to *close the research loop*: return to the MRI and ask whether the model claim was actually observed. Case comparison begins by returning to the catalog, preserving the sequence for the next case.

## Interaction rules

1. A compatible case must load before the next visual step is available. Steps 2–5 unlock in sequence; the map permits revisiting completed steps. A record-only case explains the block and remains readable.
2. The next action sits near the step map, above lengthy image or WebGL content. It is disabled until the selected source files are ready.
3. Earlier steps can be revisited without losing the case selection. Direct links to a model remain supported for expert use.
4. Source data, derived annotation counts, generic 2D/3D anatomy, and simulated EP outputs use distinct language. No visual color alone carries the distinction.
5. Optional monitoring, therapy, QSRE, regeneration, mathematics, and review screens are reachable through a disclosed branch, not inserted into the main five-step narrative.
6. Search and filtering operate on the compact catalog; MRI and heavy workspaces load on demand.

## What needs validation

- **First impression:** Can a new research user state what the site does, which data are real, and the first action after 20 seconds?
- **Navigation:** Can they complete the five steps in order, return to the source MRI, and switch to a second case without guidance? Count wrong turns and abandoned tasks.
- **Interpretation:** After EP mapping, can they identify which values were simulated? Treat mistaken classification as a critical error, not a cosmetic issue.
- **Record-only recovery:** Can they understand why a case has no paired visualization and find a compatible case?
- **Accessibility and responsiveness:** Test keyboard, screen reader, 200–400% zoom, reduced motion, narrow viewport, and slow source loads. Record completion and failure evidence.
- **Performance:** Measure cold catalog load, input-to-result time, selected MRI load, and time to interactive for each WebGL view on representative devices. No “instant” or “10/10” claim follows from a local fast-path measurement.

See [user journey](user-journey.md) for the concise map and [usability standard](usability-and-cognitive-load.md) for the broader evaluation protocol.
