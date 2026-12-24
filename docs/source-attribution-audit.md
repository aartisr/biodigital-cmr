# Source, Attribution, and License Audit

**Status: Partial.** This is a repository-level provenance record, not a legal
opinion, independent scientific review, or certification that every source and
asset has been credited. Do not describe attribution as complete until the open
items below are resolved.

## Confirmed project attribution and code license

- The project owner confirmed that Aarti S Ravikumar is the sole creator. The
  conflicting author line in `src/types/bdcmr.ts` was corrected to match.
- The project owner confirmed Apache License 2.0 as the intended license for
  the repository. The root `LICENSE`, `package.json` metadata, and source SPDX
  headers reflect that intent.
- Apache-2.0 applies only to material the project has the right to license. It
  does not change dataset terms, dependency licenses, trademark rights, or
  rights in assets whose origin has not been established.

## Dataset and publication sources

The application catalogue links to several external sources. Separately, this repository contains EMIDEC training files and the current Vite production build emits a hosted catalog plus MRI/mask assets for all 100 training cases. The app reads selected EMIDEC images and masks in the browser and derives count-based schematic inputs. It does not benchmark or clinically validate the dataset. See [current implementation](./current-implementation.md).

| Resource | Source and citation | Verified scope and reuse boundary |
| --- | --- | --- |
| PTB-XL | [PhysioNet, version 1.0.3](https://physionet.org/content/ptb-xl/1.0.3/); Wagner P, et al. *PTB-XL: A Large Publicly Available ECG Dataset*. Scientific Data. 2020. [doi:10.1038/s41597-020-0495-6](https://doi.org/10.1038/s41597-020-0495-6). | A public 12-lead ECG dataset with MI-related statements; not an MI-only cohort. Follow current PhysioNet terms and citation requirements. |
| EMIDEC | [Official dataset page](https://emidec.com/dataset); Lalande A, et al. *Emidec: A Database Usable for the Automatic Evaluation of Myocardial Infarction from Delayed-Enhancement Cardiac MRI*. Data. 2020;5(4):89. [doi:10.3390/data5040089](https://doi.org/10.3390/data5040089). | The source describes personal registration, CC BY-NC-SA 4.0, mandatory citation, and noncommercial scientific-research use. BD-CMR's checkout includes training files; its production build packages all 100 case MRI/mask pairs. Public deployment can serve them. Confirm the intended distribution complies with current terms before publishing. |
| ACDC | [Official challenge page](https://www.creatis.insa-lyon.fr/Challenge/acdc/); Bernard O, et al. *Deep Learning Techniques for Automatic MRI Cardiac Multi-Structures Segmentation and Diagnosis: Is the Problem Solved?* IEEE Transactions on Medical Imaging. 2018;37(11):2514–2525. [doi:10.1109/TMI.2018.2837502](https://doi.org/10.1109/TMI.2018.2837502). | Includes five diagnostic groups, including heart failure with infarction; it is not a dedicated infarct-segmentation dataset. Check the current challenge/database terms and citation requirements. |

## Other research citation currently surfaced in the interface

Skourtis SS, Waldeck DH, Beratan DN. *Fluctuations in Biological and
Bioinspired Electron-Transfer Reactions*. Annual Review of Physical Chemistry.
2010;61:461–485. [doi:10.1146/annurev.physchem.012809.103436](https://doi.org/10.1146/annurev.physchem.012809.103436).
This is background theory only; it does not validate BD-CMR's illustrative
parameters or establish electron transfer in myocardial tissue.

## Authenticity corrections recorded

- Removed the former dataset-benchmarking interface that displayed fabricated
  case characteristics, signals, molecular values, and outcomes as dataset
  results. The replacement is a source catalogue only.
- Reframed QSRE charts and outputs as synthetic indices or illustrative
  proxies; removed an unsupported p-value, claimed physiological baselines,
  unsupported entropy-production assertions, and unimplemented stimulation
  safety thresholds.
- Renamed the stochastic grid to make clear that it does not solve a
  Fokker–Planck equation. The barrier calculation is an illustrative 1D proxy,
  not a biological electron-transfer prediction.
- Removed an unused external-dataset patient loader so the retired benchmark
  pathway cannot inject dataset-like values into the synthetic telemetry state.

These corrections reduce specific misleading claims; they do not establish that
all scientific language elsewhere in the repository has been independently
verified.

## Open provenance and attribution items

1. **Logo assets:** The origin and reuse license of
   `public/bdcmr-logo.png` and its size variants have not been established. The
   project owner will verify them. Until then, do not claim those assets are
   cleared for reuse or redistribution.
2. **Dependency licenses:** This audit did not generate a software bill of
   materials or review the individual licenses and notices for all direct and
   transitive npm dependencies. Preserve upstream notices and complete that
   review before redistribution or institutional deployment.
3. **Scientific model references:** The displayed electron-transfer background
   is cited, but the Fokker–Planck/Kramers, conductivity/tensor, and graph
   formulations do not yet have a complete source-by-source bibliography in
   the interface. They must remain explicitly illustrative until their
   assumptions and appropriate sources are documented and reviewed.
4. **Other assets and external content:** This pass did not establish the
   creation or license of every image, icon, font, dataset-derived item, or
   external text that may be present in the repository or deployed bundle.
5. **Current terms:** Dataset, publication, and dependency pages can change.
   Link reachability is not evidence that a citation is accurate, access is
   permitted, or a dataset is suitable for a research question.

## Release checklist

Before asserting complete attribution or distributing a research build:

- resolve and record the logo asset origin and permission;
- generate and review a dependency license/SBOM report, including bundled
  notices;
- cite the primary sources and parameter provenance for every scientific model
  claim, or remove or explicitly label unsupported claims as illustrative;
- re-check official dataset terms and all citations used in the release; and
- preserve the distinction between source links, synthetic demonstrations,
  imported research data, and validated findings.

See the [public citation guidance](../wiki/Citation-and-Attribution.md) for
project and dataset citations. This audit should be updated alongside material
changes to source records, model claims, dependencies, or bundled assets.
