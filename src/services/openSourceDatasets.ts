export interface PublicDatasetSource {
  readonly id: 'ptb-xl' | 'emidec' | 'acdc';
  readonly name: string;
  readonly scope: string;
  readonly datasetUrl: string;
  readonly accessAndReuse: string;
  readonly publicationCitation: string;
  readonly publicationUrl: string;
}

export const PUBLIC_MI_DATASET_SOURCES: readonly PublicDatasetSource[] = [
  {
    id: 'ptb-xl',
    name: 'PTB-XL',
    scope:
      'A public 12-lead ECG dataset. Its annotations include myocardial-infarction-related statements; it is not an MI-only cohort.',
    datasetUrl: 'https://physionet.org/content/ptb-xl/1.0.3/',
    accessAndReuse:
      'PhysioNet lists version 1.0.3 as open access. Follow the current dataset terms and citation requirements.',
    publicationCitation:
      'Wagner P, et al. PTB-XL: A Large Publicly Available ECG Dataset. Scientific Data. 2020. doi:10.1038/s41597-020-0495-6.',
    publicationUrl: 'https://doi.org/10.1038/s41597-020-0495-6',
  },
  {
    id: 'emidec',
    name: 'EMIDEC',
    scope:
      'Delayed-enhancement cardiac MRI with case information and label masks for myocardium, infarction, and no-reflow. The training dataset contains 100 cases.',
    datasetUrl: 'https://emidec.com/dataset',
    accessAndReuse:
      'Registration is required. The source specifies CC BY-NC-SA 4.0 and additional non-commercial scientific-research terms; review the current terms before use.',
    publicationCitation:
      'Lalande A, et al. Emidec: A Database Usable for the Automatic Evaluation of Myocardial Infarction from Delayed-Enhancement Cardiac MRI. Data. 2020;5(4):89. doi:10.3390/data5040089.',
    publicationUrl: 'https://doi.org/10.3390/data5040089',
  },
  {
    id: 'acdc',
    name: 'Automated Cardiac Diagnosis Challenge (ACDC)',
    scope:
      'Cardiac MRI and reference labels for five diagnostic groups, including heart failure with infarction. It is not a dedicated infarct-segmentation dataset.',
    datasetUrl: 'https://www.creatis.insa-lyon.fr/Challenge/acdc/',
    accessAndReuse:
      'The challenge site says the data and ground truth remain publicly available. Check the current database terms and required citation before use.',
    publicationCitation:
      'Bernard O, et al. Deep Learning Techniques for Automatic MRI Cardiac Multi-Structures Segmentation and Diagnosis: Is the Problem Solved? IEEE Transactions on Medical Imaging. 2018;37(11):2514-2525. doi:10.1109/TMI.2018.2837502.',
    publicationUrl: 'https://doi.org/10.1109/TMI.2018.2837502',
  },
];
