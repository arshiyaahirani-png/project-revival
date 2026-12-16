import {
  CelestialBody,
  surfaceGravity,
  escapeVelocity,
  localClockSpeed,
  EARTH_MASS,
  EARTH_RADIUS,
  G_SI,
  C_SI,
  formatMass,
  formatRadius,
  formatGravity,
  formatEscape,
  formatClock,
  formatSchwarzschild,
} from '@/data/bodies';
import { CircleDot, Gauge, Rocket, Hourglass, Scale, Ruler, Scaling, X } from 'lucide-react';

interface Props {
  body: CelestialBody;
  onClose: () => void;
}

function Row({ icon: Icon, label, value, accent }: { icon: typeof Gauge; label: string; value: string; accent?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 border-b border-white/5 last:border-0">
      <div className="flex items-center gap-2.5 text-slate-400">
        <Icon size={15} style={{ color: accent ?? '#67e8f9' }} />
        <span className="text-[11px] uppercase tracking-[0.15em]">{label}</span>
      </div>
      <div className="font-mono text-sm text-slate-100 tabular-nums text-right">{value}</div>
    </div>
  );
}

export default function TelemetryPanel({ body, onClose }: Props) {
  const g = surfaceGravity(body.massKg, body.radiusM);
  const v = escapeVelocity(body.massKg, body.radiusM);
  const clock = localClockSpeed(body.massKg, body.radiusM);
  const earthClock = localClockSpeed(EARTH_MASS, EARTH_RADIUS);
  const slowerPct = Math.abs((earthClock - clock) * 100);

  return (
    <div
      className="w-full shrink-0 rounded-xl border border-cyan-400/25 bg-black/70 backdrop-blur-xl shadow-[0_0_40px_rgba(34,211,238,0.12)] overflow-hidden"
      role="dialog"
      aria-label={`${body.name} telemetry`}
    >
      <div className="h-px w-full bg-linear-to-r from-transparent via-cyan-400/70 to-transparent" />
      <div className="flex items-start justify-between px-4 pt-4 pb-2">
        <div>
          <div className="text-lg font-semibold text-white tracking-wide">{body.name}</div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-cyan-300/80">{body.classification}</div>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          aria-label="Close panel"
        >
          <X size={16} />
        </button>
      </div>

      <p className="px-4 pb-3 text-xs leading-relaxed text-slate-400">{body.description}</p>

      <div className="px-4 pb-4">
        <Row icon={Scale} label="Mass" value={formatMass(body.massKg)} />
        <Row
          icon={Ruler}
          label={body.collapsed ? 'Horizon Radius' : 'Radius'}
          value={body.collapsed ? formatSchwarzschild(body.radiusM) : formatRadius(body.radiusM)}
        />
        <Row icon={CircleDot} label="Schwarzschild Rs" value={formatSchwarzschild(body.rsM)} />
        <Row icon={Gauge} label="Surface Gravity" value={formatGravity(g)} />
        <Row icon={Rocket} label="Escape Velocity" value={formatEscape(v)} />
        <Row
          icon={Hourglass}
          label="Local Clock Speed"
          value={body.collapsed ? '0 \u00D7 (frozen at the horizon)' : formatClock(clock)}
          accent={body.collapsed || clock < earthClock - 1e-12 ? '#fbbf24' : '#67e8f9'}
        />
        <div className="mt-3 rounded-lg bg-cyan-500/10 border border-cyan-400/15 px-3 py-2 text-[11px] leading-relaxed text-cyan-100/80">
          {body.collapsed
            ? `At the event horizon of ${body.name} the escape velocity equals the speed of light and time, seen from far away, stands still. Move the probe closer to watch its clock slow.`
            : slowerPct < 1e-7
            ? `Gravitational time dilation on ${body.name} is negligible \u2014 surface clocks tick essentially in sync with Earth\u2019s.`
            : `Due to gravitational time dilation, clocks on ${body.name} run ${slowerPct.toPrecision(3)}% ${clock < earthClock ? 'slower' : 'faster'} than distant clocks \u2014 and a hair ${clock < earthClock ? 'slower' : 'faster'} than on Earth.`}
        </div>
        <div className="mt-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-200">
            <Scaling size={11} className="text-cyan-300" />
            Visual Scale vs. Exact SI Math
          </div>
          <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
            3D sizes and distances are scaled so every body is easy to see. R{'\u209B'} = 2GM/c{'\u00B2'}, gravitational
            time dilation and redshift are computed with exact SI constants.
          </p>
          <p className="mt-1.5 font-mono text-[10px] leading-relaxed text-slate-300">
            d{'\u03C4'}/dt = {'\u221A'}(1 {'\u2212'} R{'\u209B'}/r) {'\u00B7'} z = 1/{'\u221A'}(1 {'\u2212'} R{'\u209B'}/r) {'\u2212'} 1
            <br />G = {G_SI.toExponential(3)} m{'\u00B3'} kg{'\u207B\u00B9'} s{'\u207B\u00B2'} {'\u00B7'} c = {C_SI.toLocaleString('en-US')} m/s
          </p>
          <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">
            Planets and stars keep their catalog radius; only a collapse shrinks a star to R{'\u209B'}. At a horizon the
            factor is held just above zero so no value divides by zero.
          </p>
        </div>
      </div>
    </div>
  );
}
