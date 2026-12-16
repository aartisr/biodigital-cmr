/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Synthetic stochastic-ensemble visualization. Generated values do not estimate
 * a myocardial state or represent calibrated thermodynamic quantities.
 */

import React, { useRef, useEffect, useState, useMemo } from 'react';
import * as d3 from 'd3';
import {
  Activity,
  Zap,
  Sliders,
  TrendingDown,
  Info,
  Maximize2,
  RefreshCw,
  Layers,
  Sparkles,
} from 'lucide-react';

export interface StochasticEntropyVisualizerProps {
  currentTimestamp: number;
  voltageMv: number;
  calciumMicroMolar: number;
  subthresholdCurrentMa: number;
  pacingActive: boolean;
  infarctConversionPercent: number;
}

interface ParticleState {
  id: number;
  v: number;       // Voltage (mV)
  ca: number;      // Calcium (uM)
  vx: number;      // Drift velocity v
  vy: number;      // Drift velocity ca
  entropyWeight: number;
}

interface EntropyTimePoint {
  timeLabel: string;
  timeSec: number;
  spreadIndex: number;
  spreadScore: number;
  scenarioOrderIndex: number;
}

export const StochasticEntropyVisualizer: React.FC<StochasticEntropyVisualizerProps> = ({
  currentTimestamp,
  voltageMv,
  calciumMicroMolar,
  subthresholdCurrentMa,
  pacingActive,
  infarctConversionPercent,
}) => {
  const phaseSpaceSvgRef = useRef<SVGSVGElement | null>(null);
  const trendSvgRef = useRef<SVGSVGElement | null>(null);

  // Simulation Controls
  const [noiseLevel, setNoiseLevel] = useState<number>(1.0); // Thermal noise factor (0.2 to 2.5)
  const [ensembleSize, setEnsembleSize] = useState<number>(160); // Number of Langevin micro-states
  const [displayMode, setDisplayMode] = useState<'contours' | 'particles' | 'both'>('both');
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Particles ref to maintain continuous physical evolution without resetting
  const particlesRef = useRef<ParticleState[]>([]);
  const historyRef = useRef<EntropyTimePoint[]>([]);

  // Initialize or update particle ensemble
  useEffect(() => {
    if (particlesRef.current.length === 0 || particlesRef.current.length !== ensembleSize) {
      const newParticles: ParticleState[] = [];
      const baseV = voltageMv || -72;
      const baseCa = calciumMicroMolar || 0.45;
      const initialSpread = pacingActive ? 4.0 : 18.0;

      for (let i = 0; i < ensembleSize; i++) {
        newParticles.push({
          id: i,
          v: baseV + (Math.random() - 0.5) * initialSpread * 2,
          ca: baseCa + (Math.random() - 0.5) * (initialSpread * 0.04),
          vx: 0,
          vy: 0,
          entropyWeight: 1 / ensembleSize,
        });
      }
      particlesRef.current = newParticles;
    }
  }, [ensembleSize, voltageMv, calciumMicroMolar, pacingActive]);

  // Derived illustrative scores for the synthetic ensemble
  const metrics = useMemo(() => {
    // Scenario parameters shape the visualization; they are not fitted physiology.
    const wellDepth = (pacingActive ? 2.5 : 0.6) * (1 + (infarctConversionPercent / 100) * 1.4);

    // Compute empirical variance from ensemble
    const particles = particlesRef.current;
    if (particles.length === 0) {
      return {
        spreadIndex: 3.8,
        spreadScore: 85.0,
        scenarioOrderIndex: 0.35,
      };
    }

    const varianceV = d3.variance(particles, (p) => p.v) ?? 45;
    const varianceCa = d3.variance(particles, (p) => p.ca) ?? 0.05;

    const spreadScore = varianceV + varianceCa * 250;

    const detSigma = Math.max(0.001, varianceV * varianceCa);
    const spreadIndex = Math.max(
      0.4,
      Math.min(5.5, 0.5 * Math.log(Math.pow(2 * Math.PI * Math.E, 2) * detSigma) * (noiseLevel * 0.6)),
    );
    const scenarioOrderIndex = Math.max(0.05, Math.min(0.98, 1 - spreadIndex / 5));

    return {
      spreadIndex: Number(spreadIndex.toFixed(2)),
      spreadScore: Number(spreadScore.toFixed(1)),
      scenarioOrderIndex: Number(scenarioOrderIndex.toFixed(3)),
    };
  }, [pacingActive, infarctConversionPercent, noiseLevel, particlesRef.current.length]);

  // Update rolling history buffer
  useEffect(() => {
    if (isPaused) return;
    const nowSec = Math.floor(currentTimestamp / 1000);
    const newEntry: EntropyTimePoint = {
      timeLabel: `${nowSec % 60}s`,
      timeSec: nowSec,
      spreadIndex: metrics.spreadIndex,
      spreadScore: metrics.spreadScore,
      scenarioOrderIndex: metrics.scenarioOrderIndex,
    };

    const history = [...historyRef.current, newEntry];
    if (history.length > 40) history.shift();
    historyRef.current = history;
  }, [currentTimestamp, isPaused, metrics]);

  // --------------------------------------------------------------------------
  // D3 Visualization 1: Phase-Space Stochastic Dispersion Cloud (Langevin Ensemble)
  // --------------------------------------------------------------------------
  useEffect(() => {
    const svg = d3.select(phaseSpaceSvgRef.current);
    if (!svg.node()) return;

    const width = 360;
    const height = 260;
    const margin = { top: 20, right: 25, bottom: 35, left: 45 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`);
    svg.selectAll('*').remove();

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    // Coordinate Scales
    const xScale = d3.scaleLinear().domain([-100, -40]).range([0, innerWidth]); // Voltage (mV)
    const yScale = d3.scaleLinear().domain([0.0, 1.2]).range([innerHeight, 0]); // Calcium (uM)

    // Grid lines
    g.append('g')
      .attr('class', 'grid')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(
        d3
          .axisBottom(xScale)
          .ticks(5)
          .tickSize(-innerHeight)
          .tickFormat(() => '')
      )
      .selectAll('line')
      .attr('stroke', '#1E293B')
      .attr('stroke-dasharray', '2,2');

    g.append('g')
      .attr('class', 'grid')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(5)
          .tickSize(-innerWidth)
          .tickFormat(() => '')
      )
      .selectAll('line')
      .attr('stroke', '#1E293B')
      .attr('stroke-dasharray', '2,2');

    // Axes
    const xAxis = d3.axisBottom(xScale).ticks(5).tickFormat((d) => `${d}mV`);
    const yAxis = d3.axisLeft(yScale).ticks(4).tickFormat((d) => `${d}µM`);

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .attr('color', '#64748B')
      .selectAll('text')
      .style('font-family', 'monospace')
      .style('font-size', '9px');

    g.append('g')
      .call(yAxis)
      .attr('color', '#64748B')
      .selectAll('text')
      .style('font-family', 'monospace')
      .style('font-size', '9px');

    // Axis Labels
    g.append('text')
      .attr('x', innerWidth / 2)
      .attr('y', innerHeight + 28)
      .attr('fill', '#94A3B8')
      .attr('text-anchor', 'middle')
      .style('font-family', 'monospace')
      .style('font-size', '10px')
      .text('Transmembrane Voltage V_m');

    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('x', -innerHeight / 2)
      .attr('y', -32)
      .attr('fill', '#94A3B8')
      .attr('text-anchor', 'middle')
      .style('font-family', 'monospace')
      .style('font-size', '10px')
      .text('[Ca²⁺]ᵢ (µM)');

    // Attractor 1: Ischemic Trap Basin (unexcitable, depolarized)
    g.append('circle')
      .attr('cx', xScale(-55))
      .attr('cy', yScale(0.72))
      .attr('r', 24)
      .attr('fill', 'none')
      .attr('stroke', 'rgba(244, 63, 94, 0.35)')
      .attr('stroke-dasharray', '3,3');

    g.append('text')
      .attr('x', xScale(-55))
      .attr('y', yScale(0.72) - 28)
      .attr('fill', '#F43F5E')
      .attr('text-anchor', 'middle')
      .style('font-family', 'monospace')
      .style('font-size', '9px')
      .text('Ischemic Basin');

    // Attractor 2: Regenerated Coherent Basin (-84 mV, low diastolic Ca)
    g.append('circle')
      .attr('cx', xScale(-84))
      .attr('cy', yScale(0.12))
      .attr('r', 22)
      .attr('fill', 'none')
      .attr('stroke', 'rgba(20, 184, 166, 0.45)')
      .attr('stroke-dasharray', '3,3');

    g.append('text')
      .attr('x', xScale(-84))
      .attr('y', yScale(0.12) - 26)
      .attr('fill', '#2DD4BF')
      .attr('text-anchor', 'middle')
      .style('font-family', 'monospace')
      .style('font-size', '9px')
      .text('Syncytial Well');

    // Step Langevin particles physical drift
    const targetV = pacingActive ? -84 : -56;
    const targetCa = pacingActive ? 0.12 : 0.72;
    const relaxationRate = (pacingActive ? 0.14 : 0.04) * (1 + subthresholdCurrentMa * 0.1);
    const diffusionStrength = (pacingActive ? 0.8 : 2.6) * noiseLevel;

    particlesRef.current.forEach((p) => {
      // Deterministic gradient drift toward attractor well -grad(U)
      const gradV = (targetV - p.v) * relaxationRate;
      const gradCa = (targetCa - p.ca) * relaxationRate;

      // Stochastic Brownian Wiener step dW
      const dW_V = (Math.random() - 0.5) * diffusionStrength * 4.0;
      const dW_Ca = (Math.random() - 0.5) * diffusionStrength * 0.08;

      p.v = Math.max(-98, Math.min(-42, p.v + gradV + dW_V));
      p.ca = Math.max(0.04, Math.min(1.15, p.ca + gradCa + dW_Ca));
    });

    const particles = particlesRef.current;

    // Render D3 Density Contour Cloud if enabled
    if (displayMode === 'contours' || displayMode === 'both') {
      try {
        const densityData = d3
          .contourDensity<ParticleState>()
          .x((d) => xScale(d.v))
          .y((d) => yScale(d.ca))
          .size([innerWidth, innerHeight])
          .bandwidth(16)
          .thresholds(6)(particles);

        const colorScale = d3
          .scaleSequential(d3.interpolateCool)
          .domain([0, d3.max(densityData, (d) => d.value) ?? 0.005]);

        g.selectAll('path.contour')
          .data(densityData)
          .enter()
          .append('path')
          .attr('class', 'contour')
          .attr('d', d3.geoPath())
          .attr('fill', (d) => colorScale(d.value))
          .attr('fill-opacity', 0.22)
          .attr('stroke', (d) => colorScale(d.value))
          .attr('stroke-opacity', 0.5)
          .attr('stroke-width', 0.8);
      } catch (err) {
        // Fallback gracefully if contours fail
      }
    }

    // Render Individual Ensemble Particles
    if (displayMode === 'particles' || displayMode === 'both') {
      const particleColor = pacingActive ? '#2DD4BF' : '#F59E0B';

      g.selectAll('circle.particle')
        .data(particles)
        .enter()
        .append('circle')
        .attr('class', 'particle')
        .attr('cx', (d) => xScale(d.v))
        .attr('cy', (d) => yScale(d.ca))
        .attr('r', (d, i) => (i % 8 === 0 ? 3.0 : 1.8))
        .attr('fill', particleColor)
        .attr('fill-opacity', 0.75)
        .attr('stroke', '#0F172A')
        .attr('stroke-width', 0.5);
    }

    // Mean Center of Mass
    const meanV = d3.mean(particles, (p) => p.v) ?? targetV;
    const meanCa = d3.mean(particles, (p) => p.ca) ?? targetCa;

    g.append('circle')
      .attr('cx', xScale(meanV))
      .attr('cy', yScale(meanCa))
      .attr('r', 5.5)
      .attr('fill', '#38BDF8')
      .attr('stroke', '#FFFFFF')
      .attr('stroke-width', 1.5);

    g.append('text')
      .attr('x', xScale(meanV) + 8)
      .attr('y', yScale(meanCa) + 3)
      .attr('fill', '#38BDF8')
      .style('font-family', 'monospace')
      .style('font-size', '9px')
      .style('font-weight', 'bold')
      .text(`⟨x⟩`);
  }, [
    currentTimestamp,
    pacingActive,
    subthresholdCurrentMa,
    infarctConversionPercent,
    noiseLevel,
    displayMode,
  ]);

  // --------------------------------------------------------------------------
  // D3 Visualization 2: Dynamic Entropy & Stochastic Variance Trajectory (Area & Line)
  // --------------------------------------------------------------------------
  useEffect(() => {
    const svg = d3.select(trendSvgRef.current);
    if (!svg.node()) return;

    const width = 440;
    const height = 260;
    const margin = { top: 20, right: 35, bottom: 35, left: 45 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`);
    svg.selectAll('*').remove();

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
    const history = historyRef.current;

    if (history.length < 2) return;

    const xScale = d3
      .scaleLinear()
      .domain([0, history.length - 1])
      .range([0, innerWidth]);

    const ySpreadScale = d3.scaleLinear().domain([0, 5.5]).range([innerHeight, 0]);
    const yVarianceScale = d3.scaleLinear().domain([0, 140]).range([innerHeight, 0]);

    // D3 Area Generator for Entropy
    const areaGenerator = d3
      .area<EntropyTimePoint>()
      .x((d, i) => xScale(i))
      .y0(innerHeight)
      .y1((d) => ySpreadScale(d.spreadIndex))
      .curve(d3.curveMonotoneX);

    // D3 Line Generator for Entropy
    const entropyLineGenerator = d3
      .line<EntropyTimePoint>()
      .x((d, i) => xScale(i))
      .y((d) => ySpreadScale(d.spreadIndex))
      .curve(d3.curveMonotoneX);

    // D3 Line Generator for Variance
    const varianceLineGenerator = d3
      .line<EntropyTimePoint>()
      .x((d, i) => xScale(i))
      .y((d) => yVarianceScale(d.spreadScore))
      .curve(d3.curveMonotoneX);

    // Gradient for Entropy Area Fill
    const defs = svg.append('defs');
    const areaGradient = defs
      .append('linearGradient')
      .attr('id', 'entropy-gradient')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');

    areaGradient.append('stop').attr('offset', '0%').attr('stop-color', '#38BDF8').attr('stop-opacity', 0.35);
    areaGradient.append('stop').attr('offset', '100%').attr('stop-color', '#38BDF8').attr('stop-opacity', 0.0);

    // Append Area Fill
    g.append('path')
      .datum(history)
      .attr('d', areaGenerator)
      .attr('fill', 'url(#entropy-gradient)');

    // Append Entropy Line
    g.append('path')
      .datum(history)
      .attr('d', entropyLineGenerator)
      .attr('fill', 'none')
      .attr('stroke', '#38BDF8')
      .attr('stroke-width', 2.2);

    // Append Variance Line
    g.append('path')
      .datum(history)
      .attr('d', varianceLineGenerator)
      .attr('fill', 'none')
      .attr('stroke', '#F59E0B')
      .attr('stroke-width', 1.8)
      .attr('stroke-dasharray', '4,2');

    // Axes
    const xAxis = d3
      .axisBottom(xScale)
      .ticks(6)
      .tickFormat((d, idx) => {
        const item = history[Math.round(Number(d))];
        return item ? item.timeLabel : '';
      });

    const yAxisSpread = d3.axisLeft(ySpreadScale).ticks(5);
    const yAxisVariance = d3.axisRight(yVarianceScale).ticks(5).tickFormat((d) => `${d}`);

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis)
      .attr('color', '#64748B')
      .selectAll('text')
      .style('font-family', 'monospace')
      .style('font-size', '9px');

    g.append('g')
      .call(yAxisSpread)
      .attr('color', '#38BDF8')
      .selectAll('text')
      .style('font-family', 'monospace')
      .style('font-size', '9px');

    g.append('g')
      .attr('transform', `translate(${innerWidth},0)`)
      .call(yAxisVariance)
      .attr('color', '#F59E0B')
      .selectAll('text')
      .style('font-family', 'monospace')
      .style('font-size', '9px');

    // Axis Labels
    g.append('text')
      .attr('x', -innerHeight / 2)
      .attr('y', -32)
      .attr('transform', 'rotate(-90)')
      .attr('fill', '#38BDF8')
      .attr('text-anchor', 'middle')
      .style('font-family', 'monospace')
      .style('font-size', '10px')
      .text('Synthetic spread index');

    g.append('text')
      .attr('x', innerHeight / 2)
      .attr('y', -innerWidth - 26)
      .attr('transform', 'rotate(90)')
      .attr('fill', '#F59E0B')
      .attr('text-anchor', 'middle')
      .style('font-family', 'monospace')
      .style('font-size', '10px')
      .text('Combined spread score');

    // Current latest point highlight
    const lastIdx = history.length - 1;
    const lastItem = history[lastIdx];
    if (lastItem) {
      g.append('circle')
        .attr('cx', xScale(lastIdx))
        .attr('cy', ySpreadScale(lastItem.spreadIndex))
        .attr('r', 4.5)
        .attr('fill', '#38BDF8')
        .attr('stroke', '#FFFFFF')
        .attr('stroke-width', 1.5);
    }
  }, [currentTimestamp, isPaused]);

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-5 text-slate-100 shadow-xl">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-amber-400 font-semibold mb-1">
            <Activity className="w-4 h-4 text-amber-400" />
            <span>SYNTHETIC STOCHASTIC ENSEMBLE</span>
          </div>
          <h3 className="text-base font-bold text-white tracking-tight">
            Illustrative ensemble spread and scenario scores
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
            Browser-generated randomized points and illustrative transformations; not a physiological measurement, thermodynamic result, or treatment-response estimate.
          </p>
        </div>

        {/* Live HUD Metric Badges */}
        <div className="flex items-center gap-2.5 flex-wrap font-mono text-xs">
          <div className="p-2 bg-slate-950/80 rounded-lg border border-sky-500/30">
            <span className="text-[10px] text-slate-400 block uppercase">Spread index</span>
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-bold text-sky-400 tabular-nums">
                {metrics.spreadIndex}
              </span>
            </div>
          </div>

          <div className="p-2 bg-slate-950/80 rounded-lg border border-amber-500/30">
            <span className="text-[10px] text-slate-400 block uppercase">Combined spread score</span>
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-bold text-amber-400 tabular-nums">
                {metrics.spreadScore}
              </span>
            </div>
          </div>

          <div className="p-2 bg-slate-950/80 rounded-lg border border-emerald-500/30">
            <span className="text-[10px] text-slate-400 block uppercase">Scenario order index</span>
            <div className="flex items-baseline gap-1">
              <span className="text-sm font-bold text-emerald-400 tabular-nums">
                {metrics.scenarioOrderIndex}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono bg-slate-950/70 p-3 rounded-lg border border-slate-800">
        <div className="flex items-center gap-4 flex-wrap">
          {/* Noise Slider */}
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[11px] uppercase">Noise scale:</span>
            <input
              type="range"
              min="0.3"
              max="2.5"
              step="0.1"
              value={noiseLevel}
              onChange={(e) => setNoiseLevel(parseFloat(e.target.value))}
              className="w-24 accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <span className="text-amber-300 font-bold tabular-nums w-8">
              {noiseLevel.toFixed(1)}x
            </span>
          </div>

          {/* Ensemble Size */}
          <div className="flex items-center gap-2">
            <span className="text-slate-400 text-[11px] uppercase">Ensemble:</span>
            <div className="flex items-center gap-1">
              {[80, 160, 280].map((sz) => (
                <button
                  key={sz}
                  onClick={() => setEnsembleSize(sz)}
                  className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                    ensembleSize === sz
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          {/* Layer View Mode */}
          <div className="flex items-center gap-1">
            <span className="text-slate-400 text-[11px] uppercase mr-1">Layer:</span>
            {(['both', 'contours', 'particles'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setDisplayMode(mode)}
                className={`px-2 py-0.5 rounded text-[11px] uppercase transition-colors ${
                  displayMode === mode
                    ? 'bg-sky-500 text-slate-950 font-bold'
                    : 'bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* State Indicators */}
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-1 rounded text-[10px] font-semibold border ${
              pacingActive
                ? 'bg-teal-500/20 text-teal-300 border-teal-500/40'
                : 'bg-rose-500/20 text-rose-300 border-rose-500/40'
            }`}
          >
            {pacingActive ? 'PACING COUPLING: ACTIVE' : 'UNCOUPLED DISPERSION'}
          </span>

          <button
            onClick={() => setIsPaused((prev) => !prev)}
            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-xs transition border border-slate-700"
          >
            {isPaused ? 'Resume' : 'Pause'}
          </button>
        </div>
      </div>

      {/* D3 Dual Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: 2D Phase-Space Stochastic Contour Dispersion */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
            <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300">
              <Layers className="w-3.5 h-3.5 text-sky-400" />
              <span>Phase-Space Ensemble {displayMode === 'contours' ? '(D3 Contours)' : '(Langevin)'}</span>
            </div>
            <span className="text-[10px] font-mono text-slate-500">
              {ensembleSize} micro-states
            </span>
          </div>

          <div className="w-full aspect-[36/26] flex items-center justify-center">
            <svg ref={phaseSpaceSvgRef} className="w-full h-full block" />
          </div>

          <div className="mt-2 text-[11px] font-mono text-slate-400 flex justify-between pt-2 border-t border-slate-800/80">
            <span>Spread index: <strong className="text-white">{metrics.spreadIndex}</strong></span>
            <span>Scenario order: <strong className="text-sky-300">{(metrics.scenarioOrderIndex * 100).toFixed(1)}%</strong></span>
          </div>
        </div>

        {/* Right: Real-time Entropy Trajectory & Variance Evolution */}
        <div className="lg:col-span-7 bg-slate-950 border border-slate-800 rounded-xl p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800/80 mb-2">
            <div className="flex items-center gap-1.5 text-xs font-mono text-slate-300">
              <TrendingDown className="w-3.5 h-3.5 text-amber-400" />
              <span>Synthetic spread-index trend</span>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-sky-400" />
                <span className="text-slate-400">Spread index</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-0.5 bg-amber-400" />
                <span className="text-slate-400">Spread score</span>
              </span>
            </div>
          </div>

          <div className="w-full aspect-[44/26] flex items-center justify-center">
            <svg ref={trendSvgRef} className="w-full h-full block" />
          </div>

          <div className="mt-2 text-[11px] text-slate-400 flex items-center justify-between pt-2 border-t border-slate-800/80 font-mono">
            <span>Scenario order index: <strong className="text-sky-300">{(metrics.scenarioOrderIndex * 100).toFixed(1)}%</strong></span>
          </div>
        </div>
      </div>

      {/* Model boundary */}
      <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-lg text-xs text-slate-300 flex flex-col md:flex-row md:items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="leading-relaxed text-slate-400">
              <strong className="text-slate-200">Interpretation:</strong> This browser-generated toy ensemble is not fitted to observed cardiac data. Its scores are not thermodynamic quantities, myocardial state estimates, arrhythmia-risk measures, or evidence that pacing changes tissue behavior.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
