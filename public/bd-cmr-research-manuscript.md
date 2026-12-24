# From Observed Infarct to Simulated Electrical Wave: An Evidence-Bound Research Interface for Cardiac MRI

**Manuscript type:** Software design and research perspective; APA 7 style draft<br>
**Project:** BD-CMR (BioDigital CMR) and the independently released `electro-physiology` packages<br>
**Prepared from repository checkout:** December 23, 2026<br>
**Authorship note:** BD-CMR credits Aarti S Ravikumar as its creator. This draft is a repository-based synthesis, not an approved submission or a claim of authorship on anyone's behalf. Confirm author order, affiliations, contributions, permissions, and journal requirements before submission.<br>
**Status:** Not peer reviewed. No clinical validation or human-subject evaluation is reported here. Statements about implementation refer to this working tree, which contains uncommitted changes; a commit hash alone does not reproduce it.

## Abstract

**Background.** Delayed-enhancement cardiac MRI and infarct annotations can support structural inquiry, but they do not measure electrical propagation. A visual research interface risks making modeled propagation appear observed. **Objective.** To implement and critically characterize a source-first workflow that separates patient-derived evidence from schematic and simulated outputs, and to define a testable role for QSRE. **Methods.** We inspected the current BD-CMR code, its local EMIDEC training-case catalog, the published dataset description, upstream electrophysiology package boundary, and software checks. We traced one case through source viewing, structural projection, electrophysiology (EP) simulation, and optional QSRE exploration. **Results.** The catalog exposes 100 anonymized training records; 86 image–mask pairs pass the app's limited grid-compatibility gate and 14 remain record only. Case P069 includes 4,263 myocardium, 1,309 infarct, and 356 no-reflow *labeled voxels* in the current generated catalog. The interface links that source to generic 2D/3D anatomy and modeled electrical behavior, but the graph, stochastic, barrier, and tensor demonstrations in QSRE do not provide patient-specific physiology or feed the EP solver. Automated software checks establish implementation behavior, not biological validity. **Conclusion.** BD-CMR is an inspectable research interface with a falsifiable proposition: its staged provenance may improve hypothesis formation and reduce confusion between observation and simulation. No user or clinical study has yet tested that proposition. Neither QSRE benefit nor diagnostic utility is established.

**Keywords:** cardiac MRI; myocardial infarction; EMIDEC; cardiac electrophysiology; simulation; data provenance; research interface; cognitive accessibility

## Introduction

A delayed-enhancement MRI can show infarct-associated tissue and microvascular obstruction patterns. EMIDEC provides real, anonymized examinations, case information, and expert-reviewed masks for research on these patterns (Lalande et al., 2020). Electrical reentry is a distinct phenomenon: scar architecture can shape potential conduction pathways, but observing a scar mask does not by itself reveal an individual's conduction velocity, pacing response, phase singularity, or future ventricular tachycardia (Cronin et al., 2020; Clayton et al., 2020). Computational EP work necessarily adds assumptions about geometry, tissue behavior, and model parameters (Lopez-Perez et al., 2019).

The design problem is therefore epistemic as well as technical. A vivid heart animation can be useful for asking mechanistic questions, while also inviting an unwarranted inference that the animation is a patient measurement. BD-CMR's research proposition is to make that inference inspectable. The interface lets a reader begin with a source image, pass through a stated abstraction, perturb a model, and then return to a compact account of what remains unknown. This follows guidance to show task steps, current location, and the next action clearly (World Wide Web Consortium [W3C], 2021), and to present complex controls at the point of need rather than as an undifferentiated feature list (Whitenton, 2021).

**Research question.** Can one browser workflow make a real source record, a schematic structural projection, and a simulated EP response explorable together while preserving users' ability to distinguish them? The present paper reports the implementation and its evidence boundaries. It does not answer that question with a user study or clinical endpoint.

**Testable propositions.** (H1) Compared with an otherwise equivalent interface lacking explicit provenance and sequence, this workflow will reduce the proportion of users who classify a simulated EP output as a patient measurement. (H2) Adding QSRE and Advanced Math to the source-and-EP workflow will increase the number of independently judged, discriminating experimental hypotheses without increasing that same source/model error. Neither proposition is a result of the present study. A failure on source/model comprehension defeats the intended value even if engagement or hypothesis counts rise.

## Design basis and methods

### Source material

The [EMIDEC dataset](https://www.emidec.com/dataset) comprises 100 training cases: 33 in the non-infarct group and 67 in the infarct group. The training files include case text, NIfTI image volumes, and label masks; the mask codes cover background, cavity, myocardium, infarct, and no-reflow (Lalande et al., 2020). These are research cases collected retrospectively, not a live patient feed. EMIDEC's site describes personal registration and noncommercial scientific-research conditions under CC BY-NC-SA 4.0. The code license does not supersede those conditions. The repository's [current implementation guide](current-implementation.md) records which files are packaged into a production build and the resulting redistribution concern.

BD-CMR computes a catalog of file availability, case-text fields, label voxel counts, and image–mask grid compatibility. It does not register or resample mismatched pairs. Its gate requires equal image dimensions and checks corresponding affine values to a tolerance of 0.01; passing cannot establish anatomical registration or annotation quality ([grid check](../src/services/miResearch/niftiVolume.ts)). The image and mask are combined only when that check passes. In this checkout, 86 cases pass and 14 are marked *record only*. The denominator is all 100 local training records; this is an implementation compatibility result, not a quality score for EMIDEC or a clinical adjudication. Search uses the compact catalog; the selected MRI volume loads on demand ([case metadata](../src/services/miResearch/emidecCaseMetadata.ts), [case search](../src/services/miResearch/emidecCaseSearch.ts), [case loader](../src/services/miResearch/emidecCaseLoader.ts), [catalog plugin](../vitePlugins/emidecLocalDatasetPlugin.ts)).

### Claim and evidence protocol

We classify every result by its evidential origin before interpreting it. **Source** means an EMIDEC image, mask, or case-text field; an annotation is a supplied expert label, not an infallible biological truth. **Derived source summary** means a deterministic count or compatibility decision calculated from those files. **Schematic** means a generic visual geometry informed by source summaries. **Simulation** means an output of assumed equations, parameters, or rules. **Proposed validation** means a study design with no collected result. This classification prevents a software test, visually persuasive rendering, or published result from a different system from becoming an unsupported patient-level claim. It also follows the context-of-use and credibility discipline in FDA modeling guidance (Food and Drug Administration, 2023), without suggesting this prototype has regulatory clearance.

For the present report, we inspected the local catalog and relevant implementation paths, traced P069 through the interface, and reviewed automated checks. We did not independently re-annotate images, measure users, run a clinical EP comparison, or audit all physical image registrations. The ten highlighted cases are a convenience set chosen to exercise contrasting labels; they are not a random sample or a test cohort ([selection](../src/config/emidecEpCases.ts)).

### Five-stage research path

The working interface now tells one coherent story for a selected case ([research shell](../src/components/EmidecResearchApp.tsx), [journey indicator](../src/components/EmidecJourney.tsx)):

1. **Choose a case.** Search all 100 training records or filter to ten contrasting examples. The case record provides source fields, mask counts, and whether combined imaging is available.
2. **Inspect the MRI.** Look at the actual source image and supplied annotations before interpreting any model. The source viewer distinguishes 2D overlays from a 3D rendering of mask labels ([viewer](../src/components/research/MiCmrCaseViewer.tsx)).
3. **See the twin heart.** View the selected mask's count-based regional summary on a generic 2D or 3D heart. Shape, beat, and marker placement remain illustrations, not MRI reconstruction ([projection](../src/services/miResearch/researchHeartProjection.ts), [twin](../src/components/EmidecTwinHeart.tsx)).
4. **Explore electrical activity.** Use an EMIDEC-mask-derived substrate in the standalone EP package to explore pacing, propagation, rotor heuristics, and virtual electrograms. These are modeled responses, not recorded electroanatomic maps ([adapter](../src/features/dashboard/EpMappingWorkspace.tsx), [EP consumer contract](electrophysiology-consumer.md)).
5. **Interpret the evidence.** The app recaps observed mask counts, the model steps, and open questions. A previous-step control preserves context; other simulation workspaces are an optional branch rather than a required jump.

The path is intentionally short and visible. It borrows the explicit step and progress pattern from W3C cognitive accessibility guidance (W3C, 2021). It also uses an expert escape hatch: optional tools remain reachable without replacing the primary next action, consistent with guidance for complex applications (Kaplan, 2020). After interpretation, named branches open QSRE and Advanced Math while retaining the selected case context. Our World in Data's interactive chart redesign is a useful reference for placing essential reading controls first and deeper settings and provenance near the object being explored (Boukarim et al., 2023). These sources informed design choices; they do not validate BD-CMR's usability.

### Model and software boundaries

The standalone `@aartisr/ep-core` and `@aartisr/ep-react` packages are pinned to release artifacts, and BD-CMR consumes them through a compatibility layer ([manifest](ep-release-manifest.json), [consumer notes](electrophysiology-consumer.md)). The current EP detector bundle is stabilized at installation so a transient finding must persist for consecutive samples before it is reported; the reported event remains observable for the run while current rotor count continues to update. This is a user-interface stability correction, not evidence of detector sensitivity or specificity ([patch](../scripts/stabilize-ep-detector.mjs)).

Other workspaces include monitoring, therapy, regeneration projections, mathematical exploration, review, and integration concepts. The EMIDEC case ID and some source fields are carried into those workspaces, but their telemetry, treatment, and outcome displays are generated scenarios ([simulation bridge](../src/services/miResearch/emidecSimulationProfile.ts)). They cannot be cited as EMIDEC outcomes. The current release lacks real-time physiology, patient-specific EP calibration, EHR/PACS connectivity, authenticated clinical authorization, and prospective outcome validation.

### QSRE as an additive research hypothesis lab

The QSRE modules add a *different class of question* to the source viewer and EP solver: sensitivity of an idealized electron-barrier proxy, a hand-built stochastic state grid, a procedural conductivity field, and a fixed small connectivity graph. Advanced Math makes candidate equations and validation conditions inspectable. WKB-style barrier modeling, stochastic-state descriptions, tensors, and graph analysis are established mathematical ideas; their presence in QSRE is an implementation choice, not a claim to have discovered those ideas. The current software can demonstrate that these formula-driven outputs respond to scenario inputs, but it cannot show that they correspond to myocardial tissue, explain this EMIDEC case, improve EP predictions, or regenerate cells. In particular, QSRE outputs do not feed the EP solver; the graph's selected bridge edges do not improve its currently sampled path-fidelity score in the fixed demonstration. The [QSRE value and validation dossier](qsre-value-and-validation.md) gives the exact software demonstration, comparator, and proposed blinded study of whether QSRE improves research question formation without increasing source-versus-model confusion.

One fixed-input illustration clarifies the distinction between sensitivity and validity. Increasing the assumed barrier width from 1 to 3 nm changes the implemented transmission proxy from approximately 6.33 × 10⁻⁶ to 2.65 × 10⁻¹⁶; neither width nor barrier height is measured in an EMIDEC case. Changing an input of a hand-built stochastic grid from 0 to 2 mA changes its constructed scenario index from 0.4075 to 0.7075; the implementation is not a solved Fokker–Planck equation or observed tissue regeneration. Enabling 65 edges in the fixed graph leaves its five-path sampled fidelity at 0.654 in both conditions. A procedural tensor diagnostic changes from 4.8 to 2.61 when its patch flag changes; that does not measure conductivity. These are reproducible software responses, including one negative result, and are therefore useful for rejecting overclaims, not evidence of patient benefit ([reproduction details](qsre-value-and-validation.md)).

Research on cardiac digital twins motivates examining multiple scales, while identifying unresolved personalization, reproducibility, and clinical-validation challenges (Cluitmans et al., 2024). A small prospective VT-ablation feasibility study used patient-specific 3D MRI-derived models, clinical mapping, intervention, and follow-up (Chrispin et al., 2026). Those outcomes belong to that distinct system and do not transfer to QSRE. FDA modeling guidance likewise distinguishes implementation verification from real-world validation for a stated context of use (Food and Drug Administration, 2023). The appropriate present QSRE claim is an inspectable, falsifiable **research sandbox**; additive usefulness remains a testable proposition.

## Implemented contributions and their evidence status

“Contribution” here means a discernible design or engineering feature in this repository. It does **not** establish global novelty, priority, clinical effectiveness, or superiority over prior research.

| Contribution | Working implementation | Evidence boundary |
| --- | --- | --- |
| Source-first narrative | Five visible steps with one next action and an interpretation endpoint | Cognitive benefit requires user testing |
| Full training-cohort discovery | 100-case compact catalog, query, filters, and sorting | Search speed on other devices is unmeasured |
| Curated comparison set | Ten varied examples remain a quick filter | Selection is illustrative, not representative sampling |
| Image–mask compatibility gate | Matching-grid check with record-only fallback | Not registration or independent annotation review |
| On-demand MRI exploration | Source slices, label overlay, and mask-surface rendering | Not a diagnostic imaging workstation |
| Source-to-schematic bridge | Mask counts projected into AHA-style regional summaries | Not anatomical reconstruction or calibrated scar burden |
| Dual-view heart | 2D and 3D schematic displays linked to one source case | Shape and motion are generic |
| Mask-informed EP sandbox | Selected mask influences substrate in a reusable EP engine | Propagation and electrograms are simulations |
| Stable mechanism presentation | Detector finding survives a brief transient; current count updates | No diagnostic validation of the heuristic |
| Reusable EP package boundary | Pinned release artifacts and compatibility exports | Release provenance is software provenance only |
| Generated scenario laboratory | Monitoring, therapy, regeneration, QSRE, math, review, and integration screens | Outputs are illustrative and may rely on arbitrary scaling |
| Provenance and limitation copy | Source/model language appears before detailed exploration | Comprehension is untested |
| Performance-oriented composition | Compact catalog, browser cache, lazy-loaded heavy workspaces | No representative-device performance study |
| Reproducible software checks | TypeScript, automated tests, production build, bundle validation | Passing tests do not prove scientific or clinical correctness |
| MI phenotype and scenario vocabulary | Typed infarct phenotypes, coverage manifest, scenario packs, and validation functions ([MI configuration](../src/config/mi/taxonomy.ts)) | Representation framework, not a validated disease classifier |
| Regeneration hypothesis sandbox | Applicability checks and generated recovery projections ([projection service](../src/services/mi/runRegenerationProjection.ts)) | No observed tissue regeneration or treatment efficacy |
| QSRE mathematical exploration | Quantum, stochastic, tensor, topology, and entropy modules ([QSRE services](../src/services/qsre/qsreKernel.ts)) | Exploratory equations, not established myocardial mechanisms |
| Role-oriented presentation | Persona contracts, component bundles, and workspace rules ([persona configuration](../src/config/personaExperiences.ts)) | Client presentation is not clinical access control |
| Research-content governance | Typed registry, validation, draft and publication lifecycle ([content model](mi-research-content-model.md)) | Editorial workflow is not scientific peer review |
| Artifact and review tools | Simulation exports, review screens, snapshot and report concepts ([export service](../src/services/assessment/simulationExport.ts)) | Artifacts require explicit simulation labels and independent interpretation |
| Integration seams | Adapter contracts and disabled or guarded clinical connection pathways ([research foundation](clinical-research-foundation.md)) | No active hospital connection or authenticated clinical policy |

The repository also contains persona-oriented components, capability presentation, export/review flows, MI scenario taxonomy, and mathematical hypotheses ([architecture](architecture.md), [implementation guide](current-implementation.md)). They are research software ideas or guarded prototypes, not separate validated clinical innovations. A future novelty review should compare each claim against existing cardiac modeling and image-visualization systems before any priority assertion.

### Credit, provenance, and priority

| Element used in this manuscript | Credit due | Claim retained by BD-CMR |
| --- | --- | --- |
| Clinical examinations, challenge design, case fields, MRI, and supplied masks | EMIDEC investigators and contributing clinical/imaging teams; cite Lalande et al. (2020) and follow the [dataset's attribution and use terms](https://www.emidec.com/dataset) | Parsing, display, and explicit separation of source from modeled output |
| Established infarct and ventricular-arrhythmia knowledge | Clinical consensus and prior modelers (Cronin et al., 2020; Lopez-Perez et al., 2019; Clayton et al., 2020) | A question-led presentation of this literature's limits in the interface |
| Cardiac digital-twin research and clinical feasibility reports | Cluitmans et al. (2024) and Chrispin et al. (2026), among others | No claim to their validation, patient-specific geometry, intervention results, or priority |
| Electrophysiology engine and its API | The independently released `@aartisr/ep-core` and `@aartisr/ep-react` packages and their [release manifest](ep-release-manifest.json) | Host integration, substrate adapter, provenance copy, and presentation stabilization |
| Generic mathematical constructs used by QSRE | Prior mathematical and physical literature; see QSRE's implementation and model-specific sourcing before a disciplinary submission | A transparent exploratory interface and explicit tests of its assumptions, with no claim to a new physical law |
| Stepwise and progressive interface patterns | W3C (2021), Kaplan (2020), Whitenton (2021), and Boukarim et al. (2023) as design influences | This particular source-to-simulation workflow; no claim that its usability is proven |
| BD-CMR conception and software work | Repository credits Aarti S Ravikumar as creator; individual code, data-processing, design, and manuscript contributions require a verified contributor statement | Only implementation and observations documented in this checkout |

This table is an attribution map, not a substitute for contributor approval or a complete prior-art search. The EMIDEC cases remain credited to their creators even when displayed in a BD-CMR figure or derived catalog. The repository's [source-attribution audit](source-attribution-audit.md) records unresolved asset provenance; it should be closed before asserting that every asset and dependency is fully cleared or credited. Any publication should include dataset access/permission details, software versions, funding, conflicts of interest, and the actual author contribution statement. Independent published outcomes are background evidence and must not be described as outcomes of this software.

## Worked example: A case as a question, not a conclusion

A reader may choose P069 because its source mask contains infarct and no-reflow labels and its image–mask pair passes this app's grid check ([curated-case configuration](../src/config/emidecEpCases.ts)). The generated catalog records 4,263 myocardium voxels, 1,309 infarct voxels, and 356 no-reflow voxels for this case. Those are counts of supplied label values in the local mask, not tissue volumes, scar percentages, independent annotation scores, or clinical severity measures. The first defensible statement is limited: *this EMIDEC source case contains supplied annotation voxels in those classes*. The reader then inspects the image and overlay to see where the supplied labels lie. On the twin-heart step, region markers summarize counts in a generic model; the markers do not claim that the drawn heart is P069's anatomy. At the EP step, the mask-derived substrate can alter simulated propagation under selected pacing and parameter settings. A visually striking rotor finding is a model result. It is not an observed P069 arrhythmia, a treatment target, or an outcome forecast. The final step returns these distinctions to the reader.

This sequence is the scientific story: **observation → explicit abstraction → controlled simulation → bounded interpretation**. Each arrow is a place where assumptions can be inspected, tested, and eventually rejected. The separately released EP engine extends the story by making electrical hypotheses reproducible across contexts, while the host app retains the obligation to state what the engine did and did not measure. Clinical EP literature describes the importance of substrate and reentry but also the complexity of actual circuits; a simplified research sandbox must not inherit clinical authority from that literature (Cronin et al., 2020; Lopez-Perez et al., 2019).

## Results, limitations, and proposed validation

### What this checkout establishes

A source-aware path and its component boundaries are implemented. The current catalog has 100 records, 86 pairs pass the app's compatibility gate, and 14 remain record only. The research shell links source, schematic, EP, and optional simulation views to one selected case. The December 23, 2026 verification run passed TypeScript checking, 159 automated tests, and a Vite production build. These are software results. No reader study, expert annotation audit, numerical EP benchmark, prospective study, or clinical comparison has been completed ([verification record](current-implementation.md)).

### Falsifiable next studies

1. **Source integrity.** Independently inspect a stratified sample of image–mask alignments and source-field parsing, including all 14 excluded pairs. Publish the mismatch categories and reproducible decision rules.
2. **Projection fidelity.** Compare each count-based region with an independently reviewed anatomical assignment. Report disagreement and uncertainty, then revise or abandon the projection if it cannot support its intended research questions.
3. **EP sensitivity.** Vary pacing site, conduction parameters, mask perturbations, and random seeds. Report how often mechanism labels change; compare with a documented reference simulator and, only when legitimately available, measured EP data.
4. **Interpretation.** Ask imaging, EP, and general research users to complete the five-step case journey. Measure step completion, wrong-turns, time, and the proportion who mistakenly identify simulated outputs as measurements. Predefine the threshold for acceptable misunderstanding.
5. **QSRE additive value.** Compare MRI-plus-EP with and without QSRE/Advanced Math in counterbalanced case tasks. Blindly grade falsifiable experimental proposals and measure whether users mistake generated values for patient measurements. The [protocol and decision rule](qsre-value-and-validation.md) separate research-task benefit from biological or clinical validation.
6. **Performance and accessibility.** Test mobile and desktop devices, keyboard and screen-reader navigation, zoom, reduced motion, long MRI load times, and return after interruption. Report median and tail latency, not a single best-case number.
7. **Distribution and governance.** Review EMIDEC registration and noncommercial terms for the intended hosting approach. Evaluate authenticated, permissioned asset delivery before claiming compliant public distribution.

### Proposed comparative protocol and decision rules

The first comparative study should enroll imaging and EP researchers plus a separate group of scientifically literate newcomers, with eligibility and recruitment reported. Each participant would complete matched case tasks in two counterbalanced conditions: (A) source MRI, mask, schematic heart, and EP simulation; (B) the same workflow with QSRE and Advanced Math. Case order and condition order would be randomized; no one should see the same case in both conditions. Both groups would receive the same explanation of source labels and model status. The protocol, sample-size rationale, exclusion rules, task time limit, scoring rubric, and analysis plan should be registered before data collection. This design tests research-task value, not therapeutic efficacy.

The primary QSRE outcome would be the count of *distinct, discriminating, falsifiable* experimental proposals per participant per case, scored without condition labels by at least two independent reviewers. A proposal must specify a measurable variable, comparison or control, competing expected outcomes, and an observation that would disconfirm the mechanism. Report reviewer agreement, between-condition effect with an uncertainty interval, and sensitivity to scoring disagreements. A separate provenance task would ask participants to classify selected statements and images as source, derived summary, schematic, or simulation. Predefine a maximum tolerable increase in false patient-measurement attributions; if that limit is exceeded, the additive-value proposition fails even if proposal counts increase. Time, workload, return-to-source success, and accessibility are secondary outcomes. This protocol can *test* QSRE's additional value, but no such observations exist in this report.

For any future physiological claim, use a separate validation ladder: verify numerical and software invariants; quantify parameter and segmentation uncertainty; compare the EP model with an established benchmark on identical substrates; test prespecified predictions against independently measured electrical or tissue data; then, if warranted, evaluate clinical outcomes under an appropriate prospective protocol. The preceding usability study cannot replace those steps (Clayton et al., 2020; Food and Drug Administration, 2023).

### Limitations

EMIDEC provides expert-reviewed source labels, not an error-free clinical ground truth. A matching NIfTI grid is necessary for this implementation's paired visualization but is not sufficient to prove anatomical registration. Source masks do not include measured electrograms, patient-specific conductivity, pacing response, or longitudinal treatment outcomes. A generic rendered heart and count-based AHA-style projection cannot be described as a physiological digital twin. Legacy scenario fields may be arbitrarily scaled. The detector is a model heuristic and its stabilized display does not make it diagnostically accurate. The initial journey has automated composition tests but no representative-user validation. The present manuscript is a transparent software design argument, not an empirical effectiveness paper.

## Conclusion

BD-CMR's strongest defensible claim is a design contribution: it gives a reader a continuous path from real cardiac MRI evidence to an explicitly modeled electrical hypothesis, and then back to the evidence boundary. QSRE adds a visible way to challenge alternative mathematical assumptions, with a measurable research-task hypothesis rather than a claimed tissue-repair effect. The central experiment is whether that extra layer improves the quality of questions *without* increasing confusion between observation, annotation, abstraction, and simulation. Until that experiment and separate physiological validation are done, the appropriate use is noncommercial research and education under the dataset's terms, not clinical decision-making.

## References

American Psychological Association. (2023). *Anatomy of a journal article* [Instructional aid]. https://apastyle.apa.org/instructional-aids/anatomy-journal-article.pdf

Boukarim, M., Swinehart, C., & Mersmann, S. (2023, October 18). *Redesigning our interactive data visualizations*. Our World in Data. https://ourworldindata.org/redesigning-our-interactive-data-visualizations

Chrispin, J., Prakosa, A., Kholmovski, E., Kolandaivelu, A., Barcelon, A., Aronis, K. N., Berger, R. D., Calkins, H., & Trayanova, N. (2026). Digital twin-guided ablation for ventricular tachycardia. *New England Journal of Medicine, 394*(13), 1345–1347. https://doi.org/10.1056/NEJMc2517822

Clayton, R. H., Aboelkassem, Y., Cantwell, C. D., Corrado, C., Delhaas, T., Huberts, W., Lei, C. L., Ni, H., Panfilov, A. V., Roney, C., & Dos Santos, R. W. (2020). An audit of uncertainty in multi-scale cardiac electrophysiology models. *Philosophical Transactions of the Royal Society A: Mathematical, Physical and Engineering Sciences, 378*(2173), 20190335. https://doi.org/10.1098/rsta.2019.0335

Cluitmans, M. J. M., Plank, G., & Heijman, J. (2024). Digital twins for cardiac electrophysiology: State of the art and future challenges. *Herzschrittmachertherapie + Elektrophysiologie, 35*, 118–123. https://doi.org/10.1007/s00399-024-01014-0

Cronin, E. M., Bogun, F. M., Maury, P., Peichl, P., Chen, M., Namboodiri, N., Aguinaga, L., Leite, L. R., Al-Khatib, S. M., Anter, E., Berruezo, A., Callans, D. J., Chung, M. K., Cuculich, P., d’Avila, A., Deal, B. J., Della Bella, P., Deneke, T., Dickfeld, T.-M., ... Zeppenfeld, K. (2020). 2019 HRS/EHRA/APHRS/LAHRS expert consensus statement on catheter ablation of ventricular arrhythmias. *Heart Rhythm, 17*(1), e2–e154. https://doi.org/10.1016/j.hrthm.2019.03.002

Food and Drug Administration. (2023). *Assessing the credibility of computational modeling and simulation in medical device submissions: Guidance for industry and Food and Drug Administration staff*. https://www.fda.gov/media/154985

Kaplan, K. (2020, November 8). *8 design guidelines for complex applications*. Nielsen Norman Group. https://www.nngroup.com/articles/complex-application-design/

Lalande, A., Chen, Z., Decourselle, T., Qayyum, A., Pommier, T., Lorgis, L., de la Rosa, E., Cochet, A., Cottin, Y., Ginhac, D., Salomon, M., Couturier, R., & Mériaudeau, F. (2020). Emidec: A database usable for the automatic evaluation of myocardial infarction from delayed-enhancement cardiac MRI. *Data, 5*(4), Article 89. https://doi.org/10.3390/data5040089

Lopez-Perez, A., Sebastian, R., Izquierdo, M., Ruiz, R., Bishop, M., & Ferrero, J. M. (2019). Personalized cardiac computational models: From clinical data to simulation of infarct-related ventricular tachycardia. *Frontiers in Physiology, 10*, Article 580. https://doi.org/10.3389/fphys.2019.00580

Whitenton, K. (2021, July 4). *Feature checklists are not enough: How to avoid making bad software*. Nielsen Norman Group. https://www.nngroup.com/articles/feature-checklists-are-not-enough/

World Wide Web Consortium. (2021). *Make each step clear*. Web Accessibility Initiative. https://www.w3.org/WAI/WCAG2/supplemental/patterns/o1p04-clear-steps/

## Repository and reporting note

This Markdown manuscript follows APA-style title, abstract, keywords, author–date citations, sections, and reference list. Pagination, double spacing, journal-specific tables, contributor statements, and formal author approval are outside Markdown. The APA article-anatomy guide was consulted for structure (American Psychological Association, 2023). The working example is this checkout, not an independently deployed or peer-reviewed system.
