import { BODIES } from '@/data/bodies';
import { Orbit, RotateCcw } from 'lucide-react';

interface Props {
  selected: string | null;
  onSelect: (id: string) => void;
  onReset: () => void;
}

export default function SelectorBar({ selected, onSelect, onReset }: Props) {
  return (
    <div className="sim-selector pointer-events-none absolute inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-4 sm:px-6 sm:pb-6">
      <div data-hud role="navigation" aria-label="Celestial bodies" className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-black/55 px-2 py-1.5 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.5)] max-w-full overflow-x-auto [scrollbar-width:none]">
        <div className="hidden lg:flex items-center gap-1.5 pl-2 pr-1 text-cyan-300/70 shrink-0">
          <Orbit size={15} />
          <span className="text-[10px] uppercase tracking-[0.25em]">ChronoHorizon</span>
        </div>
        <div className="h-5 w-px bg-white/10 hidden lg:block shrink-0" />
        {BODIES.map((b) => {
          const isSel = selected === b.id;
          const dot = b.glowColor ?? b.palette?.[0] ?? '#94a3b8';
          return (
            <button
              key={b.id}
              onClick={() => onSelect(b.id)}
              aria-pressed={isSel}
              title={b.classification}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium tracking-wide transition-all duration-200 ${
                isSel
                  ? 'bg-cyan-500/25 text-white shadow-[inset_0_0_0_1px_rgba(103,232,249,0.6),0_0_18px_rgba(34,211,238,0.25)]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span
                className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle"
                style={{ backgroundColor: dot, boxShadow: `0 0 6px ${dot}` }}
              />
              {b.name}
            </button>
          );
        })}
        <div className="h-5 w-px bg-white/10 shrink-0" />
        <button
          onClick={onReset}
          className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
        >
          <RotateCcw size={13} />
          <span className="hidden sm:inline">Reset View</span>
          <span className="sm:hidden">Reset</span>
        </button>
      </div>
    </div>
  );
}
