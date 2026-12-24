# EP and QSRE Research

[Open the main BD-CMR site](https://bdcmr.ai-aarti.com/) · [[Home]] · [Creator: Aarti S Ravikumar](https://ai-aarti.com)

## Electrophysiology: a modeled question

The EP workspace consumes a mask-derived substrate from a selected EMIDEC case and runs a separate electrophysiology model. Pacing, propagation, virtual electrograms, and rotor detection are simulated. The case MRI does not include measured conduction velocity, electrograms, or a verified arrhythmia mechanism. A transient model finding is not a clinical observation.

## QSRE: sensitivity of assumptions

Optional QSRE demonstrations explore an idealized barrier-transmission proxy, a hand-built stochastic state grid, a procedural conductivity field, and a fixed connectivity graph. They can show how outputs respond to selected inputs and expose assumptions worth testing. QSRE parameters are not measured from EMIDEC MRI, and QSRE outputs do not feed the EP solver. Neither patient benefit nor biological regeneration has been demonstrated.

The proposed value is methodological: help researchers formulate clearer questions without confusing source data with modeled behavior. That proposition requires a prespecified comparison and representative-user validation. The current graph demonstration includes a negative result; selected bridge edges do not improve the sampled path-fidelity score in its fixed example.

Read the [main site's QSRE guide](https://bdcmr.ai-aarti.com/learn/qsre.html) and [research manuscript](https://bdcmr.ai-aarti.com/bd-cmr-research-manuscript.pdf), then [follow a source case](https://bdcmr.ai-aarti.com/). This work is research software, not clinical decision support.
