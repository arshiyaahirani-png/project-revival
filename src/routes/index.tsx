import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { Magnet, Orbit } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";

import DilationLab from "@/components/sim/DilationLab";
import StellarCollapsePanel, { BlackHoleFormationPanel } from "@/components/sim/StellarCollapsePanel";
import SelectorBar from "@/components/sim/SelectorBar";
import TelemetryPanel from "@/components/sim/TelemetryPanel";
import ExplorationGuide from "@/components/sim/ExplorationGuide";
import { discover, EMPTY_DISCOVERY } from "@/data/discovery";
import {
  BLACK_HOLE_MSUN,
  BODIES,
  M_SUN_KG,
  type SandboxState,
  clampSolarMass,
  presetCollapseBody,
  sandboxBody,
} from "@/data/bodies";
import { useCollapseProgress } from "@/hooks/use-collapse-progress";

// The 3D scene needs the browser (WebGL, canvas), so it loads only after the page is live.
const Scene = lazy(() => import("@/components/sim/Scene"));

const TITLE = "ChronoHorizon — 3D Spacetime Simulator";
const DESCRIPTION =
  "Fly through the solar system in 3D and watch gravity bend time: live telemetry, gravity wells and a time-dilation lab for the planets and 13 famous stars and three real black holes, plus a stellar collapse sandbox.";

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
  const [discovery, setDiscovery] = useState(EMPTY_DISCOVERY);
  const [panelTab, setPanelTab] = useState<'telemetry' | 'lab'>('telemetry');
  const [compactSizes, setCompactSizes] = useState(false);

  const [sandbox, setSandbox] = useState<SandboxState | null>(null);
  // mirrors of the latest values, so handlers can tell when the collapse threshold is crossed
  const sandboxRef = useRef<SandboxState | null>(null);
  const selectedRef = useRef<string | null>(null);
  const updateSandbox = useCallback((next: SandboxState | null) => {
    sandboxRef.current = next;
    setSandbox(next);
  }, []);

  // one collapse run per trigger; a new nonce restarts collapseProgress from 0 (Replay Collapse)
  const [collapseRun, setCollapseRun] = useState<{ bodyId: string; nonce: number } | null>(null);
  const startCollapse = useCallback((bodyId: string) => {
    setCollapseRun((prev) => ({ bodyId, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);
  const collapseProgress = useCollapseProgress(
    collapseRun && collapseRun.bodyId === selected ? `${collapseRun.bodyId}:${collapseRun.nonce}` : null,
  );
  useEffect(() => {
    if (collapseProgress === 1 && sandbox?.collapsed && collapseRun?.bodyId === sandbox.bodyId) {
      setDiscovery((prev) => discover(prev, 'collapse'));
    }
  }, [collapseProgress, sandbox, collapseRun]);

  const catalogBody = BODIES.find((b) => b.id === selected) ?? null;
  const activeSandbox = sandbox && sandbox.bodyId === selected ? sandbox : null;
  // What the panels read: the catalog body, or its sandbox / mid-collapse version.
  const body =
    catalogBody && activeSandbox
      ? sandboxBody(catalogBody, activeSandbox.solarMass, activeSandbox.collapsed, collapseProgress)
      : catalogBody
        ? presetCollapseBody(catalogBody, collapseProgress)
        : null;

  const handleSelect = useCallback(
    (id: string | null) => {
      const changed = selectedRef.current !== id;
      selectedRef.current = id;
      setSelected(id);
      setPanelTab('telemetry');
      if (BODIES.find((b) => b.id === id)?.orbitRadius !== undefined) {
        setDiscovery((prev) => discover(prev, 'planet'));
      }
      const prev = sandboxRef.current;
      updateSandbox(prev && prev.bodyId === id ? prev : null);
      // selecting a black hole preset plays its formation
      if (id && changed && BODIES.find((b) => b.id === id)?.blackHole) startCollapse(id);
    },
    [startCollapse, updateSandbox],
  );

  const handleSolarMass = useCallback(
    (bodyId: string, value: number) => {
      const catalog = BODIES.find((b) => b.id === bodyId);
      if (!catalog) return;
      const solarMass = clampSolarMass(value, catalog.massKg / M_SUN_KG);
      const prev = sandboxRef.current;
      const wasCollapsed = prev?.bodyId === bodyId && prev.collapsed;
      // once the core has collapsed it stays a black hole until Reset Body
      const collapsed = wasCollapsed || solarMass >= BLACK_HOLE_MSUN;
      updateSandbox({ bodyId, solarMass, collapsed });
      if (collapsed && !wasCollapsed) startCollapse(bodyId);
    },
    [startCollapse, updateSandbox],
  );

  const handleResetBody = useCallback(() => {
    updateSandbox(null);
    setCollapseRun(null);
  }, [updateSandbox]);

  const handleReset = useCallback(() => {
    selectedRef.current = null;
    setSelected(null);
    updateSandbox(null);
    setCollapseRun(null);
    setResetSignal((s) => s + 1);
  }, [updateSandbox]);

  return (
    <main className="sim-app relative h-dvh w-screen overflow-hidden bg-[#02030a] font-sans text-slate-200">
      <ClientOnly fallback={<SceneFallback />}>
        <Suspense fallback={<SceneFallback />}>
          <Scene
            selected={selected}
            onSelect={handleSelect}
            resetSignal={resetSignal}
            showWell={showWell}
            orbitsPlaying={orbitsPlaying}
            probeDistance={probeDistance}
            sandbox={activeSandbox}
            collapseProgress={collapseProgress}
            compactSizes={compactSizes}
          />
        </Suspense>
      </ClientOnly>

      {/* top title overlay */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between px-4 pt-4 sm:px-6 sm:pt-6">
        <div data-hud>
          <h1 className="text-xl font-bold tracking-[0.3em] text-white/90 sm:text-2xl">
            CHRONO<span className="text-cyan-400">HORIZON</span>
          </h1>
          <p className="mt-0.5 text-[10px] uppercase tracking-[0.35em] text-slate-500">
            AstroGPT &middot; Spacetime Telemetry
          </p>
        </div>
      </header>

      {/* left-side toggles */}
      <div data-hud className="sim-controls absolute left-4 top-[4.5rem] z-20 flex gap-2 sm:left-6 sm:top-24">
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

      <ExplorationGuide discovery={discovery} compactSizes={compactSizes} onSizeModeChange={() => setCompactSizes((v) => !v)} onInspect={() => handleSelect('earth')}
        onCompare={() => {
          if (!body) handleSelect('earth');
          setPanelTab('lab');
          setDiscovery((prev) => discover(prev, 'compare'));
        }}
        onTryCollapse={() => handleSelect('betelgeuse')} />

      {body && catalogBody && <section className="sim-panels" data-panel-tab={panelTab} aria-label="Active body panels">
        <div data-hud className="sim-panel-tabs" role="tablist" aria-label="Body details">
          <button role="tab" aria-selected={panelTab === 'telemetry'} onClick={() => setPanelTab('telemetry')}>Telemetry &amp; Collapse</button>
          <button role="tab" aria-selected={panelTab === 'lab'} onClick={() => {
            setPanelTab('lab');
            setDiscovery((prev) => discover(prev, 'compare'));
          }}>Dilation Lab</button>
        </div>
        <div data-hud className="sim-telemetry absolute right-4 top-[7.25rem] z-20 flex max-h-[36dvh] w-[330px] max-w-[calc(100vw-2rem)] flex-col gap-4 overflow-y-auto overflow-x-hidden rounded-xl [scrollbar-width:thin] sm:right-6 sm:top-6 sm:max-h-[calc(100dvh-8.5rem)]">
          <TelemetryPanel body={body} onClose={handleReset} />
          {catalogBody.luminous && (
            <StellarCollapsePanel
              catalogBody={catalogBody}
              body={body}
              sandbox={activeSandbox}
              onSolarMassChange={(v) => handleSolarMass(catalogBody.id, v)}
              collapseProgress={collapseProgress}
              onReplayCollapse={() => startCollapse(catalogBody.id)}
              onResetBody={handleResetBody}
            />
          )}
          {catalogBody.blackHole && (
            <BlackHoleFormationPanel
              body={catalogBody}
              collapseProgress={collapseProgress}
              onReplayCollapse={() => startCollapse(catalogBody.id)}
            />
          )}
        </div>
        <div className="sim-lab">
        <DilationLab
          body={body}
          probeDistance={probeDistance}
          onProbeDistanceChange={setProbeDistance}
        />
        </div>
      </section>}

      <SelectorBar selected={selected} onSelect={handleSelect} onReset={handleReset} />
    </main>
  );
}
