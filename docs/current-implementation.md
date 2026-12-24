# Current implementation and evidence boundary

**Checkout status: 2026-12-23.** This page describes the code in this checkout. It does not certify what is currently deployed at a public URL. Older progress logs record earlier implementation states and may describe a different data boundary.

## What opens in the app

`src/main.tsx` mounts `EmidecResearchApp`. The homepage offers a guided Case P069 example or an unselected 100-case browser, both leading into a five-step path through case selection, source MRI, schematic heart, EP simulation, and evidence interpretation. One selector and browser offer **all 100 EMIDEC training cases**. No MRI volume loads until the user chooses a case; direct links to a model view use P069 as a default. The original ten examples (P069, N006, N024, P026, P055, P011, P060, P073, P019, and P001) remain a quick filter. The selection is shared by these views:

| View | Source-backed content | Modeled content |
| --- | --- | --- |
| Case record | EMIDEC case text; mask voxel counts; MRI/mask alignment check | None in the record card |
| Twin heart | Per-segment counts projected from the selected mask | 2D silhouette, 3D anatomy, motion, and marker placement are schematic, not MRI reconstruction |
| EP mapping | Selected case MRI/mask, record, and mask-derived substrate | Electrical travel, pacing, rotor detector, and virtual IEGMs |
| Source MRI | Selected NIfTI MRI and annotation mask, with 2D overlay and 3D mask surface | 3D surface rendering is a visualization of labels, not a validated diagnostic interpretation |
| Other workspaces | Selected case ID, age, sex, one recorded FEVG value, and mask-derived scenario input | Legacy overview, monitoring, imaging, therapy, review, MI scenarios, QSRE, math, and integration screens use generated telemetry, alerts, treatment, trends, and other illustrative values |

EP mapping and Source MRI have dedicated top-level tabs. The older dashboard workspaces open through **Other workspaces**. The embedded dashboard uses the shared EMIDEC case selection; its old three-case selector is not mounted. Its Research and EP entries route to the dedicated views. Its role and capability presentation is not access control.

## Source data and what the app infers

EMIDEC is a set of real, anonymized delayed-enhancement cardiac MRI examinations with case text and expert-reviewed label masks. The official dataset page lists 100 training cases, of which 33 are normal and 67 pathological, and defines mask labels 0–4. The ten highlighted examples are a deliberately varied demonstration subset, not a representative or clinically validated cohort. [Dataset, citation, and reuse terms](https://emidec.com/dataset); [annotation process](https://emidec.com/segmentation-contest).

The case catalog precomputes label voxel counts and image/mask spatial-grid status from source files. Search and filters use the compact catalog (88 KB in the current production build); MRI volumes are fetched and decoded only when selected. Filters cover case ID, age, sex, FEVG, normal/infarct group, no-reflow annotation, and visualization readiness. Users can sort by case ID, source age, or annotated infarct fraction. A small browser-session cache avoids repeated downloads when switching views.

In this checkout, 86 cases pass the app's matching NIfTI grid check. Fourteen fail it and are shown as **record only**: their case text and mask counts remain available, while views that combine MRI and mask are unavailable. P022 is one of those fourteen and was removed from the original ten examples; P019 replaced it there. The selected compatible mask is summarized into AHA-style segments by an unreviewed, count-based projection. The 2D and 3D twin heart do not reconstruct that patient's anatomy. Mask voxel counts and fractions are not clinical scar measurements. A normal-group code does not independently establish a clinical diagnosis.

The legacy simulation bridge in `src/services/miResearch/emidecSimulationProfile.ts` carries the case ID and source text age, sex, and FEVG into older components. It also applies **arbitrary scenario scaling** to mask burden for legacy scar-area and stiffness fields. Those values are not EMIDEC measurements. Other legacy telemetry, drug delivery, regeneration, and outcome values are browser-generated examples. No EMIDEC file contains longitudinal treatment response or live physiological telemetry. The source text's FEVG field is displayed in the case record as supplied; old simulation components treat its numeric value as EF percent. This bridge has not been clinically reviewed or validated.

## Dataset delivery and licensing

The repository contains the EMIDEC training files under `examples/mi-research/emidec-dataset-1.0.1`. During Vite development, a local endpoint serves the selected case. **The production Vite build currently emits a hosted catalog and the MRI and mask assets for all 100 training cases.** A public deployment of that build therefore makes those assets retrievable from the host; it is inaccurate to describe the production data as local-only or unhosted. The browser fetches selected source files from the host; the application does not upload them to a separate service.

The [EMIDEC terms](https://emidec.com/dataset) state CC BY-NC-SA 4.0 plus a restriction to noncommercial scientific research, require citation, and describe personal registration for participants. The repository's Apache-2.0 license does not replace those dataset terms. The user confirmed noncommercial research use for this project; that confirmation does not itself establish permission for every public redistribution pattern. Review the dataset's current terms and distribution approach before publishing a build that contains the files.

## Verification and limits

On 2026-12-23, the current checkout passed TypeScript checking, 159 automated tests, and a Vite production build. The tests cover the 100-case catalog and filters, ten highlighted examples' source records, image/mask grid compatibility, mask-derived EP model construction, the shared shell, detector stability, and QSRE source/model and graph boundaries. The production bundle validator passed. A visual browser check was unavailable in this session. These checks establish software behavior against repository tests, not 100% source-label accuracy, scientific validity, clinical usefulness, usability, security, or regulatory clearance.

The application is a research prototype. It has no hospital identity service, EHR/PACS integration, live monitoring feed, clinical authorization, or validated treatment pathway. Its outputs must not guide diagnosis or care. See [deployment](./vercel-deployment.md), [EP package integration](./electrophysiology-consumer.md), and the [readiness plan](./real-world-readiness-plan.md).
