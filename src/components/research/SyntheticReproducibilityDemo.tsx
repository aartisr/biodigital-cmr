import { useState } from 'react';
import fixtureInput from '../../../examples/mi-research/synthetic-demo/fixture.json?raw';
import {
  summarizeSyntheticFixture,
  type SyntheticSummaryReport,
} from '../../services/miResearch/syntheticSummary';

const calculateSha256 = async (input: string): Promise<string> => {
  if (!globalThis.crypto?.subtle) {
    throw new Error('This browser does not support secure local hashing; no result was generated.');
  }
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
};

export const SyntheticReproducibilityDemo = () => {
  const [report, setReport] = useState<SyntheticSummaryReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const runDemo = async () => {
    setRunning(true);
    setError(null);
    try {
      const sha256 = await calculateSha256(fixtureInput);
      setReport(summarizeSyntheticFixture(fixtureInput, sha256));
    } catch (caught) {
      setReport(null);
      setError(caught instanceof Error ? caught.message : 'The synthetic demonstration could not be completed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <section aria-labelledby="synthetic-demo-title" className="space-y-4 rounded-xl border border-sky-300/20 bg-sky-300/[0.045] p-5 sm:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h3 id="synthetic-demo-title" className="text-xl font-semibold text-white">Reproducibility demo</h3>
        <span className="rounded-full bg-sky-300/10 px-3 py-1 text-xs font-semibold text-sky-200">
          Synthetic software example
        </span>
      </div>
      <p className="max-w-3xl leading-relaxed text-slate-300">
        Run a deterministic summary over six fabricated, generic numbers. The calculation and SHA-256
        input hash run in this browser; nothing is uploaded and no network request is made.
      </p>
      <p className="text-sm font-medium text-slate-200">
        Not MI data, patient data, physiological measurements, clinical evidence, or a validated research method.
      </p>
      <button
        type="button"
        onClick={() => { void runDemo(); }}
        disabled={running}
        className="min-h-11 rounded-lg bg-sky-300 px-4 py-2 font-semibold text-slate-950 hover:bg-sky-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 disabled:cursor-wait disabled:opacity-70"
      >
        {running ? 'Running synthetic demo…' : 'Run synthetic demo'}
      </button>
      {error && <p role="alert" className="rounded-lg border border-rose-300/25 bg-rose-300/[0.06] p-3 text-sm text-rose-100">{error}</p>}
      {report && (
        <div className="space-y-4 rounded-lg border border-white/10 bg-slate-950/45 p-4" aria-live="polite">
          <p role="status" className="font-semibold text-slate-100">
            Reproduced locally · {report.observationCount} synthetic observations · status {report.dataStatus}
          </p>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="mb-2 text-left font-semibold">Fabricated group summaries</caption>
              <thead>
                <tr className="border-b border-white/15">
                  <th scope="col" className="px-3 py-2">Generic group</th>
                  <th scope="col" className="px-3 py-2">Count</th>
                  <th scope="col" className="px-3 py-2">Arithmetic mean</th>
                </tr>
              </thead>
              <tbody>
                {report.groups.map((group) => (
                  <tr key={group.label} className="border-b border-white/10">
                    <th scope="row" className="px-3 py-2 font-medium">{group.label}</th>
                    <td className="px-3 py-2">{group.observationCount}</td>
                    <td className="px-3 py-2">{group.mean}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-slate-300">
            Second group mean minus first: <strong>{report.secondMinusFirstMean}</strong>
            {' '}<span className="text-slate-400">(generic arithmetic only; groups are sorted alphabetically)</span>
          </p>
          <p className="break-all text-xs text-slate-400">
            SHA-256 of exact fixture input: <code>{report.input.sha256}</code>
          </p>
          <details className="rounded-lg border border-white/10 p-3">
            <summary className="cursor-pointer font-medium">Inspect complete machine-readable report</summary>
            <pre className="mt-3 max-h-96 overflow-auto rounded bg-slate-950 p-3 text-xs text-slate-100">
              {JSON.stringify(report, null, 2)}
            </pre>
          </details>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-400">
            {report.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
          </ul>
        </div>
      )}
      <p className="text-xs text-slate-500">
        Command-line reproduction: <code>npm run reproduce:mi-research-demo</code>;
        verify against the committed report with <code>npm run verify:mi-research-demo</code>.
      </p>
    </section>
  );
};
