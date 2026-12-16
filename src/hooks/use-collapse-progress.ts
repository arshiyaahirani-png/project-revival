import { useEffect, useState } from "react";

import { COLLAPSE_DURATION_MS } from "@/data/bodies";

/**
 * collapseProgress for the current collapse run: 0 → 1 over COLLAPSE_DURATION_MS.
 * A new runKey restarts it (Replay Collapse); no run means "finished" (1).
 */
export function useCollapseProgress(runKey: string | null): number {
  const [state, setState] = useState<{ key: string | null; p: number }>({ key: null, p: 1 });

  useEffect(() => {
    if (!runKey) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setState({ key: runKey, p: 1 });
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / COLLAPSE_DURATION_MS));
      setState({ key: runKey, p });
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [runKey]);

  if (!runKey) return 1;
  return state.key === runKey ? state.p : 0;
}
