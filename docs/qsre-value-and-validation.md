# QSRE in BD-CMR: an additive research offering and the evidence required to prove its value

**Status: 23 December 2026.** This is a product and research claim map for the current checkout, not a report of clinical efficacy, a calibrated physiology model, or a completed user study. QSRE means **Quantum–Stochastic Regeneration Engine** in the repository. The name describes a set of exploratory modules; it does not establish quantum effects or myocardial regeneration.

## The complete case story

1. **Observe.** EMIDEC provides a real, anonymized delayed-enhancement MRI, expert-reviewed mask labels, and a limited case record. Its challenge concerns infarct segmentation and case classification, not electrical mapping or treatment outcome (Lalande et al., 2020).
2. **Translate.** BD-CMR displays those labels and projects counts onto a generic 2D/3D heart. This is a schematic handoff, not a reconstruction of the person's anatomy.
3. **Probe.** The EP workspace asks how a chosen, mask-derived substrate behaves under simulated pacing. Wavefronts, rotor findings, and electrograms are modeled output, not EMIDEC measurements.
4. **Expand the hypothesis space.** QSRE asks different research questions: how an idealized barrier proxy changes with distance; how assumed state distributions respond to scenario inputs; how a generated conductivity field changes; and how chosen bridge edges alter a small graph. These questions concern candidate mechanisms and sensitivity, not a demonstrated therapy.
5. **Challenge the assumptions.** Advanced Math specifies equations, implementation limits, sensitivity examples, and measurements needed to reject or refine each hypothesis. The reader returns to the original MRI to see where observation stopped.

The additive **offering** is an inspectable workflow for generating and auditing mechanistic questions alongside structural imaging and EP simulation. Its possible **value** is better research question formation, explicit controls, and clearer provenance. No measured improvement over an MRI-plus-EP workflow has yet been shown.

## What each layer can answer today

| Layer | Current evidence/input | Distinct question | What it cannot answer |
| --- | --- | --- | --- |
| EMIDEC source viewer | MRI, mask, case text | Where are the supplied tissue labels? | Electrical behavior or treatment effect |
| Schematic twin heart | Mask summaries on generic geometry | How might those labels be explained spatially? | Patient-specific anatomy or conductivity |
| EP mapping | Mask-derived scenario substrate and chosen parameters | What propagation does this EP solver produce? | This person's measured electrograms or VT risk |
| QSRE | Mostly fixed or generated parameters; selected case ID and some source fields remain as context | Which alternative mechanism assumptions are sensitive to a chosen input? | A calibrated cross-scale prediction, regeneration, safety, or benefit |
| Advanced Math | Equations and sensitivity controls | Which assumptions would have to be measured and tested? | Proof that any equation describes this case |

**Current coupling boundary.** The QSRE calculations do not feed the EP solver. The selected EMIDEC case is carried into the legacy simulation profile with source age, sex, and one supplied EF value; mask burden becomes an arbitrarily scaled scenario field. QSRE receives generated cellular, pacing, dosing, and vital-sign values. The fixed 7 × 7 graph and tensor field do not use the selected MRI geometry or mask. The quantum barrier defaults are not estimated from tissue. Calling these views a patient-specific QSRE model would be inaccurate ([simulation bridge](../src/services/miResearch/emidecSimulationProfile.ts), [QSRE workspace](../src/features/dashboard/QsreEngineWorkspace.tsx), [graph](../src/services/qsre/combinatorialTopology.ts)).

## Reproducible software demonstration, not biological proof

The following checks exercise the current source functions with fixed scenario inputs. They show that the software exposes assumptions and can be inspected. They cannot show that the assumptions are biologically true or useful to researchers.

| Module and fixed comparison | Current software output | Interpretation |
| --- | --- | --- |
| Barrier width 1 vs. 3 nm, other defaults fixed | Transmission proxy approximately `6.33e-6` vs. `2.65e-16` | The idealized WKB-style formula is distance-sensitive by construction; neither width nor barrier height is measured in an EMIDEC case. |
| Synthetic grid at 0 vs. 2 mA, viability input 35 | “Regenerated scenario” index `0.4075` vs. `0.7075` | This hand-built grid responds to the input formula. It does not solve the Fokker–Planck equation or measure regeneration. |
| Fixed graph, bridge flag off vs. on at density 0.8 | 0 vs. 65 chosen bridge edges; sampled path fidelity `0.654` in both states | The current five sampled paths do not demonstrate a conduction gain from the bridges. A previous display formula reduced a risk-like index merely because the flag was on; that unsupported reduction was removed. |
| Tensor field at the scar center, patch flag off vs. on | Generated `g11` changes from `4.8` to `2.61` | This is an explicit change to a procedural field. It is not a measured material effect or proof of reduced arrhythmia. |

These values can be reproduced by calling the functions in [`src/services/qsre/`](../src/services/qsre/) with the inputs above; the graph no-gain boundary is checked in [`tests/qsreEvidenceBoundary.test.ts`](../tests/qsreEvidenceBoundary.test.ts). Passing a software test verifies an implementation property, not scientific validity. The graph view now labels its output as a proxy and the tensor view displays computed field diagnostics rather than fixed “smooth” or “eliminated” claims.

## What external research contributes—and does not transfer

Published cardiac digital-twin work supports the general importance of linking imaging, mechanistic simulation, and validation. It does **not** validate QSRE. Cluitmans et al. (2024) describe barriers including reproducibility, uncertain scar characterization, incomplete electrical personalization, and the need for rigorous clinical studies. A 2026 ten-person feasibility study used **patient-specific 3D MRI-derived heart models** to guide VT ablation and reported encouraging procedural and follow-up results (Chrispin et al., 2026). That workflow had geometry, clinical electrophysiology, intervention, and follow-up that this EMIDEC-based QSRE sandbox does not have. Its outcomes must not be presented as QSRE outcomes.

The FDA's modeling credibility guidance distinguishes **verification** (whether software implements its equations) from **validation** (how accurately the model represents reality) and requires a stated context of use, risk, and supporting evidence. We use that distinction here as a research planning discipline; this app is not a medical-device submission (FDA, 2023).

## A study that could establish additive research value

**Context of use:** Noncommercial research and education. A researcher uses QSRE to formulate, compare, and reject candidate *experimental* hypotheses about post-infarct mechanisms. They do not choose patient care or a treatment from its output.

**Comparator:** The same BD-CMR source MRI, annotations, twin heart, EP model, and ordinary literature access, with QSRE and Advanced Math hidden. Randomize qualified researchers to counterbalanced case tasks: comparator first or QSRE first. Use several MRI-ready EMIDEC cases and record case order. Pre-register the protocol, sample size, rubric, and analysis before collecting results.

**Primary outcome:** The number of *valid, discriminating, falsifiable* experimental proposals produced within a fixed time. A blinded panel scores whether each proposal states a measurable variable, control or null condition, expected competing outcomes, and a reason the available MRI/EP information is insufficient. Count duplicate or unsupported claims separately. Report the between-condition difference with uncertainty intervals; do not turn a within-software response into a result.

**Critical safety and comprehension outcome:** The proportion of participants who incorrectly say QSRE values were measured in the selected patient, or that the app proves regeneration, safety, or clinical benefit. QSRE is not an additive success if this error rises, regardless of the number of ideas generated. Measure time to a defensible conclusion, workload, and ease of returning to source evidence as secondary outcomes.

**Technical prerequisites:** Record input values, software version, random seeds, and exact outputs for every run; test numerical invariants and parameter sensitivity; compare any proposed EP extension with an established simulation framework on synthetic benchmark problems; and quantify uncertainty due to MRI masks, assumed material parameters, and solver choices. The current graph uses a fixed 7 × 7 lattice and a small path sample; the stochastic grid is a chosen mixture, not a solved partial differential equation. These limits need removal or explicit retention in each future context of use.

**Biological validation, if claimed later:** Independently measure conductivity, cellular voltage and calcium dynamics, material geometry and contact, electron transfer where relevant, and tissue conduction under prespecified controls. Test predictions on held-out preparations. Human outcome claims would require separate ethically approved clinical studies with appropriate comparators. EMIDEC alone cannot supply these endpoints.

## Decision rule for the offering

The current repo supports a **transparent exploratory research sandbox** that sits beside source imaging and an EP simulation. It does **not** yet prove that QSRE improves research quality, predicts arrhythmia, or repairs myocardium. If the comparative study improves blinded hypothesis quality without increasing source-versus-model confusion, we can claim measured additive value for that research task. If it fails, narrow or remove the offering. Claims of physiological or clinical benefit require the separate validation ladder above.

## References

Chrispin, J., Prakosa, A., Kholmovski, E., Kolandaivelu, A., Barcelon, A., Aronis, K. N., Berger, R. D., Calkins, H., & Trayanova, N. (2026). Digital twin-guided ablation for ventricular tachycardia. *New England Journal of Medicine, 394*(13), 1345–1347. https://doi.org/10.1056/NEJMc2517822

Cluitmans, M. J. M., Plank, G., & Heijman, J. (2024). Digital twins for cardiac electrophysiology: State of the art and future challenges. *Herzschrittmachertherapie + Elektrophysiologie, 35*, 118–123. https://doi.org/10.1007/s00399-024-01014-0

Food and Drug Administration. (2023). *Assessing the credibility of computational modeling and simulation in medical device submissions: Guidance for industry and Food and Drug Administration staff*. https://www.fda.gov/media/154985

Lalande, A., Chen, Z., Decourselle, T., Qayyum, A., Pommier, T., Lorgis, L., de la Rosa, E., Cochet, A., Cottin, Y., Ginhac, D., Salomon, M., Couturier, R., & Meriaudeau, F. (2020). Emidec: A database usable for the automatic evaluation of myocardial infarction from delayed-enhancement cardiac MRI. *Data, 5*(4), 89. https://doi.org/10.3390/data5040089
