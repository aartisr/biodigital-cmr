/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Quantum-Stochastic & Metabolic Throughput Correlation Chart
 * Recharts visualizer of synthetic, co-generated series. It does not measure
 * quantum tunneling, ATP flux, or any cellular state.
 */

import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  TrendingUp,
  Download,
  Info,
  CheckCircle2,
} from 'lucide-react';

export interface QuantumMetabolicDataPoint {
  timeLabel: string;
  timestamp: number;
  mechanismIndex: number;
  stateIndex: number;
  outcomeIndex: number;
  responseIndex: number;
}

interface QuantumMetabolicCorrelationChartProps {
  currentTimestamp: number;
  subthresholdCurrentMa: number;
  pacingActive: boolean;
  infarctConversionPercent: number;
}

export const QuantumMetabolicCorrelationChart: React.FC<QuantumMetabolicCorrelationChartProps> = ({
  currentTimestamp,
  subthresholdCurrentMa,
  pacingActive,
  infarctConversionPercent,
}) => {
  const [timeWindowSec, setTimeWindowSec] = useState<30 | 60 | 120>(60);
  const [visibleSeries, setVisibleSeries] = useState({
    quantum: true,
    atp: true,
    sarcomere: true,
    fokker: true,
  });

  // Generate correlated multi-channel time-series data
  const data: QuantumMetabolicDataPoint[] = useMemo(() => {
    const points: QuantumMetabolicDataPoint[] = [];
    const count = timeWindowSec;
    const baseOutcome = pacingActive
      ? 35 + subthresholdCurrentMa * 10 + infarctConversionPercent * 0.15
      : 25;

    for (let i = count; i >= 0; i--) {
      const tSec = Math.max(0, count - i);
      const progressFactor = Math.min(1.0, (tSec / count) * 0.7 + (infarctConversionPercent / 100) * 0.5);

      const oscillation = Math.sin((tSec * Math.PI) / 8);
      const microNoise = Math.sin(tSec * 1.7) * 1.5;

      const mechanismIndex = Math.min(
        98.5,
        Math.max(15, 32 + progressFactor * 58 + (pacingActive ? 10 : -8) + microNoise),
      );

      const stateIndex = Math.min(
        99.0,
        Math.max(10, 25 + progressFactor * 65 + (pacingActive ? 12 : -12) + oscillation * 2.0),
      );

      const outcomeIndex = Math.min(
        95,
        Math.max(10, baseOutcome + (mechanismIndex / 100) * 30 + oscillation * 2 + microNoise),
      );

      const responseIndex = Math.min(90, Math.max(5, 15 + outcomeIndex * 0.55 + microNoise));
      points.push({
        timeLabel: `T-${i}s`,
        timestamp: currentTimestamp - i * 1000,
        mechanismIndex: Number(mechanismIndex.toFixed(1)),
        stateIndex: Number(stateIndex.toFixed(1)),
        outcomeIndex: Number(outcomeIndex.toFixed(1)),
        responseIndex: Number(responseIndex.toFixed(1)),
      });
    }

    return points;
  }, [timeWindowSec, currentTimestamp, subthresholdCurrentMa, pacingActive, infarctConversionPercent]);

  // Descriptive correlation between two co-generated series; not an inferential statistic.
  const pearsonCorrelation = useMemo(() => {
    if (data.length < 2) return { r: 0, r2: 0 };
    const n = data.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;
    let sumY2 = 0;

    data.forEach((d) => {
      const x = d.mechanismIndex;
      const y = d.outcomeIndex;
      sumX += x;
      sumY += y;
      sumXY += x * y;
      sumX2 += x * x;
      sumY2 += y * y;
    });

    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    const r = denominator === 0 ? 0 : numerator / denominator;
    return {
      r: Number(r.toFixed(3)),
      r2: Number((r * r).toFixed(3)),
    };
  }, [data]);

  const handleExportCSV = () => {
    const headers = 'Time,MechanismIndex,StateIndex,OutcomeIndex,ResponseIndex\n';
    const rows = data
      .map(
        (d) =>
          `${d.timeLabel},${d.mechanismIndex},${d.stateIndex},${d.outcomeIndex},${d.responseIndex}`
      )
      .join('\n');
    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `synthetic_scenario_indices_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col gap-5 text-slate-100">
      {/* Header & synthetic-series summary */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-teal-400 font-semibold mb-1">
            <TrendingUp className="w-4 h-4 text-teal-400" />
            <span>SYNTHETIC SERIES DEMONSTRATION</span>
          </div>
          <h3 className="text-base font-bold text-white tracking-tight">
            Correlated scenario indices
          </h3>
          <p className="text-xs text-slate-400 mt-0.5 max-w-2xl">
            All values are generated by this interface as arbitrary 0–100 scenario indices; they are not biological measurements or validated model outputs.
          </p>
        </div>

        {/* Statistical Correlation & Export Badges */}
        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <div className="p-2 bg-slate-950/80 rounded-lg border border-teal-500/30 flex items-center gap-2.5 font-mono text-xs">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="text-slate-400 text-[10px] block uppercase">Within-demo correlation</span>
              <span className="text-emerald-300 font-bold tabular-nums">
                r = {pearsonCorrelation.r} (R² = {pearsonCorrelation.r2})
              </span>
            </div>
            <span className="text-[10px] text-teal-400 bg-teal-500/10 px-1.5 py-0.5 rounded border border-teal-500/20">
              descriptive only
            </span>
          </div>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-mono transition-colors border border-slate-700"
            title="Download timeseries CSV"
          >
            <Download className="w-3.5 h-3.5 text-teal-400" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Control Strip: Time Window & Series Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono bg-slate-950/60 p-2.5 rounded-lg border border-slate-800">
        {/* Series Filter Checkboxes */}
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-slate-400 text-[11px] uppercase tracking-wider">Metrics:</span>
          
          <button
            onClick={() => setVisibleSeries((prev) => ({ ...prev, quantum: !prev.quantum }))}
            className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
              visibleSeries.quantum
                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                : 'text-slate-500 bg-slate-900 border border-slate-800'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-sky-400" />
            <span>Mechanism scenario index</span>
          </button>

          <button
            onClick={() => setVisibleSeries((prev) => ({ ...prev, atp: !prev.atp }))}
            className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
              visibleSeries.atp
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-500 bg-slate-900 border border-slate-800'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Outcome scenario index</span>
          </button>

          <button
            onClick={() => setVisibleSeries((prev) => ({ ...prev, fokker: !prev.fokker }))}
            className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
              visibleSeries.fokker
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-500 bg-slate-900 border border-slate-800'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>State scenario index</span>
          </button>

          <button
            onClick={() => setVisibleSeries((prev) => ({ ...prev, sarcomere: !prev.sarcomere }))}
            className={`flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
              visibleSeries.sarcomere
                ? 'bg-violet-500/20 text-violet-300 border border-violet-500/40'
                : 'text-slate-500 bg-slate-900 border border-slate-800'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-violet-400" />
            <span>Response scenario index</span>
          </button>
        </div>

        {/* Time Window Selector */}
        <div className="flex items-center gap-1">
          <span className="text-slate-400 text-[11px] mr-1 uppercase">Window:</span>
          {([30, 60, 120] as const).map((w) => (
            <button
              key={w}
              onClick={() => setTimeWindowSec(w)}
              className={`px-2 py-0.5 rounded text-xs transition-colors ${
                timeWindowSec === w
                  ? 'bg-teal-500 text-slate-950 font-bold'
                  : 'bg-slate-900 text-slate-400 hover:text-slate-200'
              }`}
            >
              {w}s
            </button>
          ))}
        </div>
      </div>

      {/* Recharts Multi-Line Responsive Chart */}
      <div className="w-full h-80 sm:h-96 min-h-[350px] pt-2" style={{ minHeight: 350 }}>
        <ResponsiveContainer width="100%" height="100%" minHeight={340}>
          <LineChart data={data} margin={{ top: 10, right: 30, left: 10, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" vertical={false} />
            
            <XAxis
              dataKey="timeLabel"
              stroke="#64748B"
              fontSize={11}
              fontFamily="monospace"
              tickLine={false}
              interval={Math.floor(data.length / 8)}
            />
            
            {/* All displayed series are arbitrary scenario indices. */}
            <YAxis
              yAxisId="left"
              stroke="#64748B"
              fontSize={11}
              fontFamily="monospace"
              domain={[0, 100]}
              tickFormatter={(v) => `${v}`}
              tickLine={false}
              axisLine={false}
            />

            <YAxis
              yAxisId="right"
              orientation="right"
              stroke="#10B981"
              fontSize={11}
              fontFamily="monospace"
              domain={[0, 100]}
              tickFormatter={(v) => `${v}`}
              tickLine={false}
              axisLine={false}
            />

            <Tooltip
              content={({ active, payload, label }) => {
                if (!active || !payload || !payload.length) return null;
                return (
                  <div className="bg-slate-950/95 border border-slate-700 p-3 rounded-xl shadow-2xl font-mono text-xs text-slate-200 space-y-1.5 min-w-[220px]">
                    <div className="text-slate-400 border-b border-slate-800 pb-1 font-semibold flex justify-between">
                      <span>Timeline: {label}</span>
                      <span className="text-teal-400">Synthetic series</span>
                    </div>
                    {payload.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center text-[11px]">
                        <span style={{ color: item.color }} className="font-medium">
                          {item.name}:
                        </span>
                        <span className="font-bold tabular-nums text-white ml-2">
                          {item.value}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              }}
            />

            <Legend
              wrapperStyle={{ paddingTop: '10px', fontSize: '11px', fontFamily: 'monospace' }}
            />

            {/* Series 1: generated mechanism index */}
            {visibleSeries.quantum && (
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="mechanismIndex"
                name="Mechanism scenario index"
                stroke="#0284C7"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, fill: '#0284C7' }}
              />
            )}

            {/* Series 2: generated outcome index */}
            {visibleSeries.atp && (
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="outcomeIndex"
                name="Outcome scenario index"
                stroke="#10B981"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 5, fill: '#10B981' }}
              />
            )}

            {/* Series 3: generated state index */}
            {visibleSeries.fokker && (
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="stateIndex"
                name="State scenario index"
                stroke="#F59E0B"
                strokeWidth={2}
                strokeDasharray="4 2"
                dot={false}
                activeDot={{ r: 4, fill: '#F59E0B' }}
              />
            )}

            {/* Series 4: generated response index */}
            {visibleSeries.sarcomere && (
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="responseIndex"
                name="Response scenario index"
                stroke="#8B5CF6"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, fill: '#8B5CF6' }}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Model-boundary footer */}
      <div className="p-3.5 bg-slate-950/80 border border-slate-800 rounded-lg text-xs text-slate-300 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed text-slate-400">
            <strong className="text-slate-200">Model boundary:</strong> These deterministic indices are co-generated from demonstration inputs. They have no biological units and do not measure myocardial state, cellular metabolism, tissue injury, or treatment response. Any biological interpretation would require independent measurements, a justified model, calibration, and prospective validation.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 font-mono text-[11px] text-slate-400">
          <span>Outcome index:</span>
          <strong className="text-emerald-400 tabular-nums">
            {data[data.length - 1]?.outcomeIndex ?? 0}
          </strong>
          <span>·</span>
          <span>Mechanism:</span>
          <strong className="text-sky-400 tabular-nums">
            {data[data.length - 1]?.mechanismIndex ?? 0}
          </strong>
        </div>
      </div>
    </div>
  );
};
