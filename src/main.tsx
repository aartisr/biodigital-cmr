import {createRoot} from 'react-dom/client';
import { EmidecResearchApp } from './components/EmidecResearchApp';
import { FeatureErrorBoundary } from './components/ui/FeatureErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <FeatureErrorBoundary featureName="BD-CMR" variant="app">
    <EmidecResearchApp />
  </FeatureErrorBoundary>,
);
