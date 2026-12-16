import { Atom, RotateCcw, Sparkles } from 'lucide-react';
import {
  BLACK_HOLE_MSUN,
  CelestialBody,
  M_SUN_KG,
  MASSIVE_STAR_MSUN,
  SANDBOX_MAX_MSUN,
  SANDBOX_MIN_MSUN,
  SUPERGIANT_MSUN,
  SandboxState,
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

const pct = (m: number) => ((m - SANDBOX_MIN_MSUN) / (SANDBOX_MAX_MSUN - SANDBOX_MIN_MSUN)) * 100;

export default function StellarCollapsePanel({ catalogBody, body, sandbox, onSolarMassChange, onResetBody }: Props) {
  const catalogSolarMass = catalogBody.massKg / M_SUN_KG;
  const solarMass = clampSolarMass(sandbox?.solarMass ?? catalogSolarMass, catalogSolarMass);
  const collapsed = sandbox?.collapsed ?? false;
  const stage = stellarStage(solarMass, collapsed);

  return (
    <section
      aria-label="Stellar Mass & Collapse"
      className="w-full shrink-0 overflow-hidden rounded-xl border border-fuchsia-400/25 bg-black/65 shadow-[0_0_40px_rgba(217,70,239,0.1)] backdrop-blur-xl"
    >
      <div className="h-px w-full bg-linear-to-r from-transparent via-fuchsia-400/70 to-transparent" />
      <div className="flex items-center gap-2 px-4 pt-3 pb-2">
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
          {stage.label}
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

      <div className="px-4 pb-3">
        <button
          onClick={onResetBody}
          disabled={!sandbox}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-white/15 px-2 py-1.5 text-[10px] font-medium uppercase tracking-[0.15em] text-slate-100 transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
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
        {stage.detail}
        {collapsed
          ? ' Reset Body brings the original star back.'
          : sandbox
            ? ' Radius follows R \u221D M^0.8 from the catalog size.'
            : ` Showing ${catalogBody.name}\u2019s catalog values.`}
      </p>
      <p className="border-t border-white/10 px-4 py-2.5 text-[10px] leading-relaxed text-slate-500">
        Note: the {BLACK_HOLE_MSUN} M{'\u2609'} point is a simplified interactive threshold; real stellar collapse depends on core
        mass, mass loss and supernova physics.
      </p>
    </section>
  );
}
