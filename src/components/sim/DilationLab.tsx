import { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Satellite, Clock, Timer, Gauge } from 'lucide-react';
import {
  CelestialBody,
  dilationFactor,
  redshift,
  formatLag,
  formatElapsed,
  formatExact,
  formatFactor,
  referenceCheck,
  EARTH_MASS,
  EARTH_RADIUS,
} from '@/data/bodies';

interface Props {
  body: CelestialBody | null;
  /** Probe distance in body radii. */
  probeDistance: number;
  onProbeDistanceChange: (v: number) => void;
}

const TIME_SPEEDS = [1, 100, 10000];

interface RefClockState {
  id: string;
  name: string;
  massKg: number;
  radiusM: number;
}

const REF_CLOCKS: RefClockState[] = [
  { id: 'earth', name: 'Earth Reference', massKg: EARTH_MASS, radiusM: EARTH_RADIUS },
  { id: 'jupiter', name: 'Jupiter Reference', massKg: 1.898e27, radiusM: 6.9911e7 },
];

export default function DilationLab({ body, probeDistance, onProbeDistanceChange }: Props) {
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [probeTime, setProbeTime] = useState(0);
  const [refTimes, setRefTimes] = useState<Record<string, number>>({ earth: 0, jupiter: 0 });
  const rafRef = useRef<number | undefined>(undefined);
  const lastRef = useRef<number | undefined>(undefined);

  const probeFactor = body ? dilationFactor(body.rsM, body.radiusM * probeDistance) : 1;
  const z = body ? redshift(body.rsM, body.radiusM * probeDistance) : 0;

  // reset clocks when the body or distance changes
  useEffect(() => {
    setProbeTime(0);
    setRefTimes({ earth: 0, jupiter: 0 });
  }, [body?.id, probeDistance]);

  useEffect(() => {
    if (!playing) return;
    lastRef.current = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.25, (now - (lastRef.current ?? now)) / 1000);
      lastRef.current = now;
      // coordinate time advances at the selected multiplier
      setRefTimes((prev) => {
        const next = { ...prev };
        for (const rc of REF_CLOCKS) {
          const f = dilationFactor(rc.id === 'earth' ? 0.00887 : 2.82, rc.radiusM);
          next[rc.id] = (next[rc.id] ?? 0) + dt * speed * f;
        }
        return next;
      });
      setProbeTime((t) => t + dt * speed * probeFactor);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, speed, probeFactor]);

  if (!body) return null;

  const lag = (refTimes['earth'] ?? 0) - probeTime;
  const ref = referenceCheck(body.rsM, body.radiusM, probeDistance);

  return (
    <div data-hud className="absolute left-4 bottom-[5.5rem] z-20 w-[330px] max-w-[calc(100vw-2rem)] rounded-xl border border-cyan-400/25 bg-black/70 backdrop-blur-xl shadow-[0_0_40px_rgba(34,211,238,0.12)] max-sm:max-h-[calc(64dvh-14.5rem)] sm:max-h-[calc(100dvh-16.5rem)] overflow-y-auto overflow-x-hidden [scrollbar-width:thin] sm:left-6 sm:bottom-28 [@media(max-height:640px)]:[mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)]">
      <div className="h-px w-full bg-linear-to-r from-transparent via-cyan-400/70 to-transparent" />
      <div className="flex items-center justify-between px-4 pt-3 pb-1">
        <div className="flex items-center gap-2">
          <Timer size={15} className="text-cyan-300" />
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-white/90">Dilation Lab</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setPlaying((p) => !p)}
            className="rounded-md p-1.5 text-cyan-200 transition-colors hover:bg-white/10"
            aria-label={playing ? 'Pause clocks' : 'Start clocks'}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button
            onClick={() => {
              setProbeTime(0);
              setRefTimes({ earth: 0, jupiter: 0 });
            }}
            className="rounded-md p-1.5 text-cyan-200 transition-colors hover:bg-white/10"
            aria-label="Reset clocks"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      {/* time speed */}
      <div className="flex items-center gap-1 px-4 pb-2">
        <span className="text-[10px] uppercase tracking-[0.18em] text-slate-500 mr-1">Speed</span>
        {TIME_SPEEDS.map((s) => (
          <button
            key={s}
            onClick={() => setSpeed(s)}
            className={`rounded-sm px-2 py-0.5 text-[10px] font-mono transition-colors ${
              speed === s ? 'bg-cyan-500/30 text-white' : 'text-slate-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            {s.toLocaleString('en-US')}×
          </button>
        ))}
      </div>

      {/* clocks */}
      <div className="px-4 pb-2 space-y-1.5">
        <ClockRow
          icon={<Satellite size={13} className="text-cyan-300" />}
          label={`Probe @ ${body.name} (${probeDistance.toFixed(1)} r)`}
          time={probeTime}
          factor={probeFactor}
        />
        {REF_CLOCKS.map((rc) => (
          <ClockRow
            key={rc.id}
            icon={<Clock size={13} className="text-emerald-300" />}
            label={rc.name}
            time={refTimes[rc.id] ?? 0}
            factor={dilationFactor(rc.id === 'earth' ? 0.00887 : 2.82, rc.radiusM)}
          />
        ))}
      </div>

      {/* lag + redshift */}
      <div className="grid grid-cols-2 gap-2 px-4 pb-3">
        <div className="rounded-lg bg-amber-500/10 border border-amber-400/20 px-2.5 py-2">
          <div className="text-[9px] uppercase tracking-[0.15em] text-amber-300/80">Time Lag (vs Earth)</div>
          <div className="font-mono text-xs text-amber-100 tabular-nums mt-0.5">{formatLag(lag)}</div>
        </div>
        <div className="rounded-lg bg-fuchsia-500/10 border border-fuchsia-400/20 px-2.5 py-2">
          <div className="flex items-center gap-1 text-[9px] uppercase tracking-[0.15em] text-fuchsia-300/80">
            <Gauge size={10} /> Redshift z
          </div>
          <div className="font-mono text-xs text-fuchsia-100 tabular-nums mt-0.5">
            {!Number.isFinite(z) ? '\u2014' : z === 0 ? '0' : z < 1e-6 ? z.toExponential(3) : z.toFixed(9)}
          </div>
        </div>
      </div>

      {/* probe distance slider */}
      <div className="border-t border-white/10 px-4 py-3">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-slate-500 mb-1.5">
          <span>Probe Distance</span>
          <span className="font-mono text-cyan-300">
            {probeDistance.toFixed(1)} r = {((body.radiusM * probeDistance) / 1000).toExponential(3)} km
          </span>
        </div>
        <input
          type="range"
          min={1.2}
          max={60}
          step={0.1}
          value={probeDistance}
          onChange={(e) => onProbeDistanceChange(parseFloat(e.target.value))}
          className="w-full accent-cyan-400"
          aria-label="Probe distance in body radii"
        />
        <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
          Drag outward to move the glowing probe away from {body.name}. Clocks tick faster the farther out it drifts.
        </p>
        <div
          role="group"
          aria-label="Reference Check"
          className="mt-3 rounded-lg border border-cyan-400/15 bg-cyan-500/5 px-2.5 py-2"
        >
          <div className="text-[9px] font-semibold uppercase tracking-[0.15em] text-cyan-300/80">Reference Check</div>
          <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 font-mono text-[10px] tabular-nums">
            <dt className="text-slate-400">R{'\u209B'} = 2GM/c{'\u00B2'}</dt>
            <dd className="text-right text-slate-100">{formatExact(ref.rsM)} m</dd>
            <dt className="text-slate-400">probe r</dt>
            <dd className="text-right text-slate-100">{formatExact(ref.probeRadiusM)} m</dd>
            <dt className="text-slate-400">{'\u221A'}(1 {'\u2212'} R{'\u209B'}/r)</dt>
            <dd className="text-right text-slate-100">{formatFactor(ref.factor)}</dd>
          </dl>
        </div>
      </div>
    </div>
  );
}

function ClockRow({
  icon,
  label,
  time,
  factor,
}: {
  icon: React.ReactNode;
  label: string;
  time: number;
  factor: number;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5">
      <div className="flex items-center gap-2 min-w-0">
        {icon}
        <span className="text-[10px] text-slate-300 truncate">{label}</span>
      </div>
      <div className="text-right">
        <div className="font-mono text-xs text-white tabular-nums">{formatElapsed(time)}</div>
        <div className="font-mono text-[9px] text-slate-500">{factor.toFixed(9)}× rate</div>
      </div>
    </div>
  );
}
