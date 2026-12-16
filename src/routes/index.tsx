import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Magnet, Orbit } from "lucide-react";
import { lazy, Suspense, useCallback, useState } from "react";

import DilationLab from "@/components/sim/DilationLab";
import SelectorBar from "@/components/sim/SelectorBar";
import TelemetryPanel from "@/components/sim/TelemetryPanel";
import { BODIES } from "@/data/bodies";

// The 3D scene needs the browser (WebGL, canvas), so it loads only after the page is live.
const Scene = lazy(() => import("@/components/sim/Scene"));

const TITLE = "ChronoHorizon — 3D Spacetime Simulator";
const DESCRIPTION =
  "Fly through the solar system in 3D and watch gravity bend time: live telemetry, gravity wells and a time-dilation lab for 11 planets and stars.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function SceneFallback() {
  return (
    <div className="absolute inset-0 flex items-center justify-center">
      <span className="animate-pulse font-mono text-[11px] uppercase tracking-[0.35em] text-cyan-300/70">
        Calibrating spacetime…
      </span>
    </div>
  );
}

function Index() {
  const [selected, setSelected] = useState<string | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [showWell, setShowWell] = useState(true);
  const [orbitsPlaying, setOrbitsPlaying] = useState(true);
  const [probeDistance, setProbeDistance] = useState(4);

  const body = BODIES.find((b) => b.id === selected) ?? null;

  const handleSelect = useCallback((id: string | null) => {
    setSelected(id);
  }, []);

  const handleReset = useCallback(() => {
    setSelected(null);
    setResetSignal((s) => s + 1);
  }, []);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#02030a] font-sans text-slate-200">
      <ClientOnly fallback={<SceneFallback />}>
        <Suspense fallback={<SceneFallback />}>
          <Scene
            selected={selected}
            onSelect={handleSelect}
            resetSignal={resetSignal}
            showWell={showWell}
            orbitsPlaying={orbitsPlaying}
            probeDistance={probeDistance}
          />
        </Suspense>
      </ClientOnly>

      {/* top title overlay */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between px-4 pt-4 sm:px-6">
        <div>
          <h1 className="text-xl font-bold tracking-[0.3em] text-white/90 sm:text-2xl">
            CHRONO<span className="text-cyan-400">HORIZON</span>
          </h1>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.35em] text-slate-500">
            AstroGPT &middot; Spacetime Telemetry
          </p>
        </div>
        {body && (
          <div className="hidden text-right md:block">
            <div className="text-[10px] uppercase tracking-[0.3em] text-slate-500">Tracking</div>
            <div className="font-mono text-sm text-cyan-300">{body.name}</div>
          </div>
        )}
      </header>

      {/* left-side toggles */}
      <div className="absolute left-3 top-3 z-20 flex flex-col gap-2 sm:left-6 sm:top-24">
        <button
          onClick={() => setShowWell((v) => !v)}
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium tracking-wide backdrop-blur-xl transition-all duration-200 ${
            showWell
              ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.25)]"
              : "border-white/10 bg-black/50 text-slate-400 hover:text-white"
          }`}
          aria-pressed={showWell}
        >
          <Magnet size={13} />
          Gravity Well
        </button>
        <button
          onClick={() => setOrbitsPlaying((v) => !v)}
          className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-medium tracking-wide backdrop-blur-xl transition-all duration-200 ${
            orbitsPlaying
              ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-100 shadow-[0_0_16px_rgba(52,211,153,0.25)]"
              : "border-white/10 bg-black/50 text-slate-400 hover:text-white"
          }`}
          aria-pressed={orbitsPlaying}
        >
          <Orbit size={13} />
          Orbit Motion: {orbitsPlaying ? "On" : "Off"}
        </button>
      </div>

      {body && <TelemetryPanel body={body} onClose={handleReset} />}
      {body && (
        <DilationLab
          body={body}
          probeDistance={probeDistance}
          onProbeDistanceChange={setProbeDistance}
        />
      )}

      <SelectorBar selected={selected} onSelect={handleSelect} onReset={handleReset} />
    </main>
  );
}
