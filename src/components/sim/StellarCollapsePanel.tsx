import { Atom, CircleDot, Play, RotateCcw, Sparkles } from 'lucide-react';
import {
  BLACK_HOLE_MSUN,
  CelestialBody,
  M_SUN_KG,
  MASSIVE_STAR_MSUN,
  SANDBOX_MAX_MSUN,
  SANDBOX_MIN_MSUN,
  SUPERGIANT_MSUN,
  SandboxState,
  clamp01,
  clampSolarMass,
  formatSchwarzschild,
  stellarStage,
} from '@/data/bodies';

interface Props {
  /** The star as listed in the catalog. */
  catalogBody: CelestialBody;
  /** The star as currently simulated (catalog or sandbox values). */
  body: CelestialBody;
  sandbox: SandboxState | null;
  onSolarMassChange: (solarMass: number) => void;
  /** 0–1 progress of the collapse transition (1 = finished or not running). */
  collapseProgress: number;
  onReplayCollapse: () => void;
  onResetBody: () => void;
}

const JUMPS = [
  { mass: 1, label: 'Sun' },
  { mass: MASSIVE_STAR_MSUN, label: 'Massive' },
  { mass: SUPERGIANT_MSUN, label: 'Giant' },
  { mass: BLACK_HOLE_MSUN, label: 'Collapse' },
  { mass: SANDBOX_MAX_MSUN, label: 'Max' },
];

const STAGE_STYLE: Record<string, string> = {
  stable: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200',
  massive: 'border-amber-400/40 bg-amber-500/15 text-amber-200',
  supergiant: 'border-orange-400/50 bg-orange-500/15 text-orange-200',
  'black-hole': 'border-fuchsia-400/50 bg-fuchsia-500/15 text-fuchsia-200',
};

const MODEL_NOTE =
  'This is a simplified visual and interactive model. Real astrophysical black holes form through core-collapse supernovae, fallback, or compact binary mergers.';

/** collapseProgress as a slim bar, so the transition reads as a process rather than a switch. */
function CollapseProgressBar({ progress }: { progress: number }) {
  const p = clamp01(progress);
  const percent = Math.round(p * 100);
  return (
    <div className="px-4 pb-3">
      <div className="mb-1.5 flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-slate-400">
        <span>Collapse progress</span>
        <span className="font-mono tabular-nums text-fuchsia-200">{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label="Collapse progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1.5 w-full overflow-hidden rounded-full bg-white/10"
      >
        <div
          className="h-full rounded-full bg-linear-to-r from-fuchsia-500 to-amber-300 shadow-[0_0_10px_rgba(232,121,249,0.6)]"
          style={{ width: `${p * 100}%` }}
        />
      </div>
    </div>
  );
}

const ACTION_BUTTON =
  'flex w-full items-center justify-center gap-1.5 rounded-md border px-2 py-2 text-[10px] font-medium uppercase tracking-[0.15em] transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent';

/** Formation replay for a catalog black hole (Sagittarius A*, M87*, Cygnus X-1). */
export function BlackHoleFormationPanel({
  body,
  collapseProgress,
  onReplayCollapse,
}: {
  body: CelestialBody;
  collapseProgress: number;
  onReplayCollapse: () => void;
}) {
  const forming = clamp01(collapseProgress) < 1;
  return (
    <section
      aria-label="Black Hole Formation"
      className="w-full shrink-0 overflow-hidden rounded-xl border border-fuchsia-400/25 bg-black/70 shadow-[0_0_40px_rgba(217,70,239,0.1)] backdrop-blur-xl"
    >
      <div className="h-px w-full bg-linear-to-r from-transparent via-fuchsia-400/70 to-transparent" />
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
        <div className="flex items-center gap-2">
          <CircleDot size={15} className="shrink-0 text-fuchsia-300" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-white/90">Black Hole Formation</h2>
        </div>
        <span className="rounded-full border border-fuchsia-400/50 bg-fuchsia-500/15 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.15em] text-fuchsia-200">
          {forming ? 'Collapsing' : 'Horizon formed'}
        </span>
      </div>
      <CollapseProgressBar progress={collapseProgress} />
      <div className="px-4 pb-4">
        <button
          onClick={onReplayCollapse}
          disabled={forming}
          className={`${ACTION_BUTTON} border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25`}
        >
          <Play size={11} />
          {forming ? 'Collapsing\u2026' : 'Replay Collapse'}
        </button>
      </div>
      <p className="border-t border-white/10 px-4 py-3 text-[10px] leading-relaxed text-slate-400">
        The core of {body.name} contracts to its Schwarzschild radius of {formatSchwarzschild(body.rsM)} while the
        horizon, photon ring and disk fade in. {MODEL_NOTE}
      </p>
    </section>
  );
}

const pct = (m: number) => ((m - SANDBOX_MIN_MSUN) / (SANDBOX_MAX_MSUN - SANDBOX_MIN_MSUN)) * 100;

export default function StellarCollapsePanel({
  catalogBody,
  body,
  sandbox,
  onSolarMassChange,
  collapseProgress,
  onReplayCollapse,
  onResetBody,
}: Props) {
  const catalogSolarMass = catalogBody.massKg / M_SUN_KG;
  const solarMass = clampSolarMass(sandbox?.solarMass ?? catalogSolarMass, catalogSolarMass);
  const collapsed = sandbox?.collapsed ?? false;
  const stage = stellarStage(solarMass, collapsed);
  const collapsing = collapsed && clamp01(collapseProgress) < 1;

  return (
    <section
      aria-label="Stellar Mass & Collapse"
      className="w-full shrink-0 overflow-hidden rounded-xl border border-fuchsia-400/25 bg-black/70 shadow-[0_0_40px_rgba(217,70,239,0.1)] backdrop-blur-xl"
    >
      <div className="h-px w-full bg-linear-to-r from-transparent via-fuchsia-400/70 to-transparent" />
      <div className="flex items-center gap-2 px-4 pt-4 pb-3">
        <Atom size={15} className="shrink-0 text-fuchsia-300" />
        <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-white/90">
          Stellar Mass &amp; Collapse
        </h2>
      </div>

      <div className="flex items-center justify-between gap-3 px-4 pb-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.15em] ${STAGE_STYLE[stage.key] ?? ''}`}
        >
          {collapsed && <Sparkles size={10} />}
          {collapsing ? 'Collapsing' : stage.label}
        </span>
        <span className="font-mono text-sm tabular-nums text-fuchsia-100">
          {solarMass.toFixed(1)} M{'\u2609'}
        </span>
      </div>

      <div className="px-4">
        <input
          type="range"
          min={SANDBOX_MIN_MSUN}
          max={SANDBOX_MAX_MSUN}
          step={0.1}
          value={solarMass}
          onChange={(e) => onSolarMassChange(parseFloat(e.target.value))}
          className="w-full accent-fuchsia-400"
          aria-label="Star mass in solar masses"
        />
        {/* threshold markers under the track */}
        <div className="relative mx-2 h-4" aria-hidden="true">
          {[MASSIVE_STAR_MSUN, SUPERGIANT_MSUN, BLACK_HOLE_MSUN].map((m) => (
            <span
              key={m}
              className={`absolute top-0 h-1.5 w-px ${m === BLACK_HOLE_MSUN ? 'bg-fuchsia-400' : 'bg-white/30'}`}
              style={{ left: `${pct(m)}%` }}
            />
          ))}
          <span
            className="absolute top-1.5 -translate-x-1/2 whitespace-nowrap text-[9px] uppercase tracking-[0.12em] text-fuchsia-300/80"
            style={{ left: `${pct(BLACK_HOLE_MSUN)}%` }}
          >
            {BLACK_HOLE_MSUN} M{'\u2609'} collapse
          </span>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-1 px-4 pt-2 pb-2">
        {JUMPS.map((j) => (
          <button
            key={j.mass}
            onClick={() => onSolarMassChange(j.mass)}
            className={`rounded-md border px-1 py-1 text-center transition-colors ${
              Math.abs(solarMass - j.mass) < 0.05 && sandbox
                ? 'border-fuchsia-400/60 bg-fuchsia-500/25 text-white'
                : 'border-white/10 text-slate-300 hover:bg-white/10 hover:text-white'
            }`}
            aria-label={`Set mass to ${j.mass} solar masses (${j.label})`}
          >
            <span className="block font-mono text-[11px]">
              {j.mass} M{'\u2609'}
            </span>
            <span className="block text-[8px] uppercase tracking-wider text-slate-400">{j.label}</span>
          </button>
        ))}
      </div>

      {collapsed && <CollapseProgressBar progress={collapseProgress} />}

      <div className="grid grid-cols-2 gap-2 px-4 pb-4">
        <button
          onClick={onReplayCollapse}
          disabled={!collapsed || collapsing}
          className={`${ACTION_BUTTON} border-fuchsia-400/40 bg-fuchsia-500/15 text-fuchsia-100 hover:bg-fuchsia-500/25`}
        >
          <Play size={11} />
          {collapsing ? 'Collapsing\u2026' : 'Replay Collapse'}
        </button>
        <button
          onClick={onResetBody}
          disabled={!sandbox}
          className={`${ACTION_BUTTON} border-white/15 text-slate-100 hover:bg-white/10`}
        >
          <RotateCcw size={11} />
          Reset Body
        </button>
      </div>

      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-t border-white/10 px-4 py-3 text-[11px]">
        <dt className="uppercase tracking-[0.15em] text-slate-400">Mass</dt>
        <dd className="text-right font-mono tabular-nums text-slate-100">{body.massKg.toExponential(4)} kg</dd>
        <dt className="uppercase tracking-[0.15em] text-slate-400">Schwarzschild Rs</dt>
        <dd className="text-right font-mono tabular-nums text-slate-100">{formatSchwarzschild(body.rsM)}</dd>
        <dt className="uppercase tracking-[0.15em] text-slate-400">{collapsed ? 'Horizon radius' : 'Radius'}</dt>
        <dd className="text-right font-mono tabular-nums text-slate-100">
          {collapsed ? formatSchwarzschild(body.radiusM) : `${(body.radiusM / 1000).toExponential(3)} km`}
        </dd>
      </dl>

      <p className="px-4 pb-3 text-[10px] leading-relaxed text-slate-400">
        {collapsing
          ? 'The core is contracting toward its Schwarzschild radius while an outer shell is blown away.'
          : stage.detail}
        {collapsed
          ? ' Reset Body brings the original star back.'
          : sandbox
            ? ` Radius stays at ${catalogBody.name}\u2019s catalog value; only mass and R\u209B change.`
            : ` Showing ${catalogBody.name}\u2019s catalog values.`}
      </p>
      <p className="border-t border-white/10 px-4 py-3 text-[10px] leading-relaxed text-slate-400">
        {MODEL_NOTE} The {BLACK_HOLE_MSUN} M{'\u2609'} point is an interactive threshold; real collapse also depends on core mass and
        mass loss.
      </p>
    </section>
  );
}
