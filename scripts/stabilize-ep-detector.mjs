import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Temporary consumer patch for @aartisr/ep-react 0.1.0. Its detector displays
// each instantaneous 220 ms rotor sample, so brief phase singularities make
// the entire mechanism card alternate. Remove this when the package ships a fix.
const packageRoot = resolve('node_modules/@aartisr/ep-react');
const metadata = JSON.parse(readFileSync(resolve(packageRoot, 'package.json'), 'utf8'));
if (metadata.version !== '0.1.0') throw new Error(`Review EP detector patch for ${metadata.version}`);

const file = resolve(packageRoot, 'dist/index.js');
let source = readFileSync(file, 'utf8');
if (source.includes('EP_DETECTOR_STABILITY_PATCH_V3')) {
  console.log('EP detector stability patch already applied');
  process.exit(0);
}

const detectorBlock = `	// EP_DETECTOR_STABILITY_PATCH_V3: retain confirmed transient findings for this run.
	let detector = S({ report: $, candidate: null, samples: 0, lastPublished: 0, transientObserved: false });
	let observedReport = (raw) => ({
		...raw,
		detectedMechanism: "PROBABLE_REENTRY",
		mechanismLabel: "Transient phase singularity observed",
		summary: "A brief phase singularity was observed during this run. The active rotor count below reflects the current sample."
	});
	let publishDetector = (raw, force = false) => {
		let state = detector.current, now = performance.now();
		if (force) {
			let report = raw.detectedMechanism === "PROBABLE_REENTRY" ? {
				...raw,
				detectedMechanism: "SINUS_PROPAGATION",
				mechanismLabel: "Monitoring wave propagation",
				summary: "Waiting for a persistent pattern before reporting a mechanism."
			} : raw;
			state.report = report, state.candidate = null, state.samples = 0, state.lastPublished = now, state.transientObserved = false, ia(report);
			return;
		}
		if (state.transientObserved && raw.detectedMechanism !== "SUSTAINED_REENTRY") {
			state.candidate = null, state.samples = 0;
			if (now - state.lastPublished >= 1000) {
				let report = observedReport(raw);
				state.report = report, state.lastPublished = now, ia(report);
			}
			return;
		}
		if (raw.detectedMechanism === state.report.detectedMechanism) {
			state.candidate = null, state.samples = 0;
			if (now - state.lastPublished >= 1000) {
				state.report = raw, state.lastPublished = now, ia(raw);
			}
			return;
		}
		state.samples = state.candidate === raw.detectedMechanism ? state.samples + 1 : 1;
		state.candidate = raw.detectedMechanism;
		if (state.samples >= (raw.detectedMechanism === "SUSTAINED_REENTRY" ? 2 : 4)) {
			state.transientObserved = raw.detectedMechanism === "PROBABLE_REENTRY";
			let report = state.transientObserved ? observedReport(raw) : raw;
			state.report = report, state.candidate = null, state.samples = 0, state.lastPublished = now, ia(report);
		}
	};`;

if (source.includes('EP_DETECTOR_STABILITY_PATCH')) {
  const start = source.indexOf('\t// EP_DETECTOR_STABILITY_PATCH');
  const end = source.indexOf('\n\taa.current', start);
  if (start < 0 || end < 0) throw new Error('Existing EP detector patch has changed');
  source = source.slice(0, start) + detectorBlock + source.slice(end);
  source = source.replace('The model shows a possible brief circulating wave.', 'A brief circulating wave was observed during this run.');
  writeFileSync(file, source);
  console.log('Updated EP detector stability patch');
  process.exit(0);
}

function replaceOnce(before, after) {
  if (source.split(before).length !== 2) throw new Error(`EP detector patch anchor changed: ${before.slice(0, 70)}`);
  source = source.replace(before, after);
}

replaceOnce(
  'let Q = na, ra = S([]), [$, ia] = C(() => Q.current.analyzeState(X)), aa = S(_), oa = S(ee), sa = S(oe), ca = S(X), la = S(null);',
  `let Q = na, ra = S([]), [$, ia] = C(() => Q.current.analyzeState(X)), aa = S(_), oa = S(ee), sa = S(oe), ca = S(X), la = S(null);\n${detectorBlock}`,
);
replaceOnce('ia(Q.current.analyzeState(X));', 'publishDetector(Q.current.analyzeState(X), true);');
replaceOnce('i - n > 220 && (n = i, ia(Q.current.analyzeState(ca.current)))', 'i - n > 220 && (n = i, publishDetector(Q.current.analyzeState(ca.current)))');
replaceOnce('ra.current = [], ia(Q.current.analyzeState(X)), H(0)', 'ra.current = [], publishDetector(Q.current.analyzeState(X), true), H(0)');
replaceOnce('The model shows a possible brief circulating wave.', 'A brief circulating wave was observed during this run.');

writeFileSync(file, source);
console.log('Applied EP detector stability patch');
