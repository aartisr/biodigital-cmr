import { useMemo } from 'react';
import { PlugAndPlayGuide } from '../../components/integration/PlugAndPlayGuide';
import { createInitialBDCMRState } from '../../services/qsre/qsreKernel';

/** Self-contained plug-and-play Integration Hub workspace with memoized kernel snapshot. */
export const IntegrationHubWorkspace = () => {
  const initialEngineState = useMemo(() => createInitialBDCMRState(), []);
  return <PlugAndPlayGuide engineState={initialEngineState} />;
};
