import { useEffect, useState } from 'react';
import { Check, Compass, HelpCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { DiscoveryState } from '@/data/discovery';

interface Props {
  discovery: DiscoveryState;
  onInspect: () => void;
  onCompare: () => void;
  onTryCollapse: () => void;
  compactSizes: boolean;
  onSizeModeChange: () => void;
}

const WELCOME_KEY = 'chronohorizon-welcome-dismissed';

export default function ExplorationGuide({ discovery, onInspect, onCompare, onTryCollapse, compactSizes, onSizeModeChange }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try { setOpen(localStorage.getItem(WELCOME_KEY) !== 'yes'); }
    catch { setOpen(true); }
  }, []);

  const close = () => {
    setOpen(false);
    try { localStorage.setItem(WELCOME_KEY, 'yes'); } catch { /* Storage can be disabled. */ }
  };
  const tasks = [
    { key: 'planet' as const, label: 'Inspect a planet', action: onInspect },
    { key: 'compare' as const, label: 'Compare with Earth/Jupiter', action: onCompare },
    { key: 'collapse' as const, label: 'Collapse a star', action: onTryCollapse },
  ];
  const done = tasks.filter((task) => discovery[task.key]).length;

  return <>
    <div data-hud className="sim-discovery flex items-start gap-1.5">
      <details className="rounded-xl border border-cyan-400/20 bg-black/70 text-slate-300 shadow-lg backdrop-blur-xl">
        <summary className="cursor-pointer list-none px-3 py-2 text-[10px] font-medium tracking-wide">
          <Compass size={12} className="mr-1.5 inline text-cyan-300" />Discovery <span className="ml-2 font-mono text-cyan-300">{done}/3</span>
        </summary>
        <div className="space-y-1 border-t border-white/10 p-2">
          {tasks.map((task) => <button key={task.key} onClick={task.action} aria-label={task.label} className="flex min-h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[10px] hover:bg-white/10">
            <span className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${discovery[task.key] ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200' : 'border-slate-500'}`}>
              {discovery[task.key] && <Check size={10} />}
            </span>
            {task.label}<span className="sr-only">{discovery[task.key] ? ' — complete' : ' — not complete'}</span>
          </button>)}
          {!discovery.collapse && <TooltipProvider delayDuration={150}><Tooltip><TooltipTrigger asChild>
            <button onClick={onTryCollapse} className="rounded-md px-2 py-2 text-left text-[10px] text-amber-200 hover:bg-amber-400/10">✦ Try Betelgeuse</button>
          </TooltipTrigger><TooltipContent className="border border-amber-400/30 bg-slate-950 text-amber-100">Try collapsing me into a black hole</TooltipContent></Tooltip></TooltipProvider>}
          <button aria-label="Compact visual sizes" aria-pressed={compactSizes} onClick={onSizeModeChange} className="block w-full rounded-md border-t border-white/10 px-2 py-2 text-left text-[10px] text-slate-400">Visual sizes: <span className="text-cyan-200">{compactSizes ? 'Compact' : 'Normalized'}</span></button>
        </div>
      </details>
      <button onClick={() => setOpen(true)} aria-label="Show welcome guide" className="rounded-full border border-white/10 bg-black/70 p-2 text-cyan-200 backdrop-blur-xl hover:bg-cyan-950"><HelpCircle size={13} /></button>
    </div>
    <Dialog open={open} onOpenChange={(next) => next ? setOpen(true) : close()}>
      <DialogContent data-hud className="max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-sm overflow-y-auto rounded-2xl border-cyan-400/30 bg-slate-950/95 p-5 text-slate-200 shadow-[0_0_70px_rgba(34,211,238,0.18)]">
        <div className="text-[10px] uppercase tracking-[0.25em] text-cyan-300">Your journey through spacetime</div>
        <DialogTitle className="text-xl text-white">Welcome to ChronoHorizon</DialogTitle>
        <DialogDescription className="text-xs leading-relaxed text-slate-400">Three small discoveries. An entire universe to explore.</DialogDescription>
        <ol className="space-y-3 text-xs">
          <li><span className="mr-2 text-cyan-300">01</span><strong className="text-white">Inspect a world.</strong><p className="ml-6 mt-1 text-slate-400">Tap a body or its name below. Drag to orbit; pinch or scroll to zoom.</p></li>
          <li><span className="mr-2 text-cyan-300">02</span><strong className="text-white">Compare how time flows.</strong><p className="ml-6 mt-1 text-slate-400">Open Dilation Lab to compare your probe with Earth and Jupiter.</p></li>
          <li><span className="mr-2 text-amber-300">03</span><strong className="text-white">Turn a star into a black hole.</strong><p className="ml-6 mt-1 text-slate-400">Try Betelgeuse, then the 25 M☉ Collapse jump in Stellar Mass &amp; Collapse.</p></li>
        </ol>
        <button onClick={close} className="min-h-10 rounded-lg border border-cyan-300/40 bg-cyan-500/20 text-sm font-semibold text-cyan-100 hover:bg-cyan-500/30">Start Exploring</button>
      </DialogContent>
    </Dialog>
  </>;
}