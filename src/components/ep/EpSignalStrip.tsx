import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Pause, Play, Ruler, Trash2 } from 'lucide-react';
import type { EpElectrogramSample, EpProbeConfig } from '../../services/ep';

interface EpSignalStripProps {
  readonly probes: readonly EpProbeConfig[];
  readonly bufferRef: { readonly current: EpElectrogramSample[] };
  readonly isPlaying: boolean;
  readonly onTogglePlay: () => void;
  readonly sweepSpeedMmS: 25 | 50 | 100;
  readonly onChangeSweepSpeed: (speed: 25 | 50 | 100) => void;
  readonly fractionationDetected: boolean;
}

const CHANNEL_ROW_H = 52;

/**
 * Multi-channel virtual intracardiac electrogram (IEGM) + surface Lead II strip
 * driven directly by the live 3D cardiac wave simulator. Includes interactive
 * dual-cursor calipers on click for transparent interval (ms / BPM) inspection.
 */
export const EpSignalStrip = ({
  probes,
  bufferRef,
  isPlaying,
  onTogglePlay,
  sweepSpeedMmS,
  onChangeSweepSpeed,
  fractionationDetected,
}: EpSignalStripProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [calipers, setCalipers] = useState<[number | null, number | null]>([null, null]);
  const [measuredMs, setMeasuredMs] = useState<number | null>(null);

  const windowMs = sweepSpeedMmS === 25 ? 2400 : sweepSpeedMmS === 50 ? 1400 : 800;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(300, canvas.clientWidth);
      const cssH = probes.length * CHANNEL_ROW_H;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Clean dark oscilloscope grid
      ctx.fillStyle = '#060c18';
      ctx.fillRect(0, 0, cssW, cssH);

      const gridPx = Math.max(16, (cssW / windowMs) * 100);
      ctx.strokeStyle = 'rgba(51, 65, 85, 0.35)';
      ctx.lineWidth = 0.75;
      for (let x = 0; x <= cssW; x += gridPx) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
        ctx.stroke();
      }

      const labelW = 92;
      const plotW = Math.max(100, cssW - labelW - 8);
      const samples = bufferRef.current;
      const latestT = samples.length > 0 ? samples[samples.length - 1].timeMs : 0;
      const startT = latestT - windowMs;

      // S2 stimulus markers
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1;
      for (let i = 0; i < samples.length; i += 1) {
        const s = samples[i];
        if (!s.s2Marker || s.timeMs < startT) continue;
        if (i > 0 && samples[i - 1].s2Marker) continue;
        const x = labelW + ((s.timeMs - startT) / windowMs) * plotW;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText('S2', x + 3, 11);
      }

      // Draw each channel
      probes.forEach((probe, rowIdx) => {
        const topY = rowIdx * CHANNEL_ROW_H;
        const midY = topY + CHANNEL_ROW_H / 2;

        // Divider
        ctx.strokeStyle = 'rgba(30, 41, 59, 0.9)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, topY + CHANNEL_ROW_H);
        ctx.lineTo(cssW, topY + CHANNEL_ROW_H);
        ctx.stroke();

        // Channel label
        ctx.fillStyle = '#09111f';
        ctx.fillRect(0, topY, labelW - 4, CHANNEL_ROW_H - 1);
        ctx.fillStyle = probe.color;
        ctx.font = 'bold 11px ui-monospace, SFMono-Regular, monospace';
        ctx.fillText(probe.shortLabel, 10, midY - 2);
        ctx.fillStyle = '#64748b';
        ctx.font = '10px ui-sans-serif, system-ui, sans-serif';
        ctx.fillText(probe.role === 'BORDER_ZONE' && fractionationDetected ? 'Fractionated' : probe.role === 'ECG' ? 'Surface' : probe.role.replace('_', ' ').toLowerCase(), 10, midY + 12);

        // Waveform
        if (samples.length > 1) {
          ctx.strokeStyle = probe.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          let started = false;
          const amp = probe.role === 'ECG' ? 18 : 16;
          for (let i = 0; i < samples.length; i += 1) {
            const s = samples[i];
            if (s.timeMs < startT) continue;
            const x = labelW + ((s.timeMs - startT) / windowMs) * plotW;
            const val = s.values[probe.id] ?? 0;
            const y = midY - Math.max(-1.3, Math.min(1.3, val)) * amp;
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.stroke();
        }
      });

      // Caliper vertical lines
      calipers.forEach((frac, idx) => {
        if (frac === null) return;
        const x = labelW + frac * plotW;
        ctx.strokeStyle = idx === 0 ? '#2dd4bf' : '#f472b6';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, cssH);
        ctx.stroke();
        ctx.setLineDash([]);
      });

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [bufferRef, calipers, fractionationDetected, probes, windowMs]);

  const handleCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const labelW = 92;
    const plotW = Math.max(100, rect.width - labelW - 8);
    const x = event.clientX - rect.left;
    if (x < labelW) return;
    const frac = Math.max(0, Math.min(1, (x - labelW) / plotW));

    setCalipers((prev) => {
      if (prev[0] === null || (prev[0] !== null && prev[1] !== null)) {
        setMeasuredMs(null);
        return [frac, null];
      }
      const dt = Math.round(Math.abs(frac - prev[0]) * windowMs);
      setMeasuredMs(dt);
      return [prev[0], frac];
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#060c18]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-950/80 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xs font-semibold text-white">Coupled virtual IEGM &amp; Lead II</h3>
          <span className="text-[11px] text-slate-500">· Derived live from the 3D surface wave</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {measuredMs !== null && measuredMs > 0 && (
            <span className="flex items-center gap-1.5 rounded-md border border-teal-400/30 bg-teal-500/10 px-2 py-1 font-mono text-[11px] text-teal-200 tabular-nums">
              <Ruler className="h-3 w-3" />
              Δt {measuredMs} ms ({Math.round(60000 / measuredMs)} bpm)
            </span>
          )}
          {(calipers[0] !== null || calipers[1] !== null) && (
            <button
              type="button"
              onClick={() => { setCalipers([null, null]); setMeasuredMs(null); }}
              className="flex min-h-8 items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 text-[11px] text-slate-300 hover:bg-slate-800"
            >
              <Trash2 className="h-3 w-3" />
              Clear caliper
            </button>
          )}
          <div className="flex items-center rounded-md border border-slate-800 bg-slate-900 p-0.5" role="group" aria-label="ECG sweep speed">
            {([25, 50, 100] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                onClick={() => onChangeSweepSpeed(speed)}
                className={`rounded px-2 py-1 font-mono text-[10px] font-semibold transition ${
                  sweepSpeedMmS === speed ? 'bg-teal-500 text-slate-950' : 'text-slate-400 hover:text-white'
                }`}
              >
                {speed} mm/s
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onTogglePlay}
            className="flex min-h-8 items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 text-[11px] font-semibold text-slate-100 hover:bg-slate-800"
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {isPlaying ? 'Freeze' : 'Resume'}
          </button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        style={{ height: `${probes.length * CHANNEL_ROW_H}px` }}
        className="block w-full cursor-crosshair"
        aria-label="Multi-channel virtual intracardiac electrogram strip. Click two points to measure cycle length interval in milliseconds."
      />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 bg-slate-950 px-3.5 py-1.5 text-[11px] text-slate-500">
        <span>Tip: Click any two points on the traces to place measurement calipers (Δt in ms).</span>
        <span className="font-mono">{windowMs} ms window · synthetic uncalibrated mV</span>
      </div>
    </div>
  );
};
