"use client";

import { useState } from "react";
import Link from "next/link";
import GlobalGlobeMap from "@/components/GlobalGlobeMap";
import NeighborhoodScene3D from "@/components/NeighborhoodScene3D";
import { GLOBAL_REGIONS, GlobalRegion } from "@/data/globalDisasters";

type ActiveTab = "globe" | "neighborhood" | "methodology";

export default function HomePage() {
  const [tab, setTab] = useState<ActiveTab>("globe");
  const [selectedRegion, setSelectedRegion] = useState<GlobalRegion>(GLOBAL_REGIONS[0]);

  const handleSelectFromGlobe = (region: GlobalRegion) => {
    setSelectedRegion(region);
    setTab("neighborhood");
  };

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <span className="text-base font-bold tracking-tight text-white">Aftermath 3D</span>
          <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-xs text-cyan-300">
            {selectedRegion.country} · {selectedRegion.neighborhood}
          </span>
        </div>

        {/* Tabs */}
        <div role="tablist" className="flex items-center gap-1 rounded-xl border border-white/10 bg-slate-900/90 p-1">
          <button
            role="tab"
            aria-selected={tab === "globe"}
            onClick={() => setTab("globe")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "globe"
                ? "bg-cyan-400 text-slate-950 font-semibold"
                : "text-slate-300 hover:bg-white/5"
            }`}
          >
            Global Map
          </button>

          <button
            role="tab"
            aria-selected={tab === "neighborhood"}
            onClick={() => setTab("neighborhood")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "neighborhood"
                ? "bg-cyan-400 text-slate-950 font-semibold"
                : "text-slate-300 hover:bg-white/5"
            }`}
          >
            Neighborhood 3D
          </button>

          <button
            role="tab"
            aria-selected={tab === "methodology"}
            onClick={() => setTab("methodology")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === "methodology"
                ? "bg-cyan-400 text-slate-950 font-semibold"
                : "text-slate-300 hover:bg-white/5"
            }`}
          >
            Point Cloud & Math
          </button>

          <Link
            href="/methodology"
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-white/5"
          >
            Full Page ↗
          </Link>
        </div>
      </header>

      <div className="p-4 sm:p-6">
        {tab === "globe" && (
          <GlobalGlobeMap
            selectedRegionId={selectedRegion.id}
            onSelectRegion={handleSelectFromGlobe}
          />
        )}

        {tab === "neighborhood" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/70 px-4 py-2.5 text-xs">
              <div>
                <span className="font-semibold text-white">{selectedRegion.eventTitle}</span>
                <span className="text-slate-400"> — {selectedRegion.city}, {selectedRegion.country}</span>
              </div>
              <button
                onClick={() => setTab("globe")}
                className="rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-cyan-300 hover:bg-white/10"
              >
                ← Back to Globe
              </button>
            </div>

            <div className="h-[520px] overflow-hidden rounded-2xl border border-white/10">
              {/* Pass your existing nbhd, houses, analysis, viewMode, t, waterLevel, selectedId, onSelect, topIds props */}
              <NeighborhoodScene3D
                nbhd={/* your active Neighborhood object */ null as never}
                houses={/* your houses array */ []}
                analysis={new Map()}
                viewMode="mesh"
                t={0.6}
                waterLevel={selectedRegion.baseWaterM}
                selectedId={null}
                onSelect={() => {}}
                topIds={[]}
              />
            </div>
          </div>
        )}

        {tab === "methodology" && (
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6 space-y-4">
            <h2 className="text-lg font-bold text-white">3D Point Cloud & Damage Calculations</h2>
            <p className="text-sm text-slate-300">
              Pre- and post-event LiDAR point clouds compare elevation change ($\Delta Z = z_{\text{after}} - z_{\text{before}}$)
              and structural loss to calculate triage priority and repair estimates.
            </p>
            <Link
              href="/methodology"
              className="inline-flex rounded-lg bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
            >
              Open Dedicated /methodology Page & Calculator →
            </Link>
          </div>
        )}
      </div>
    </main>
  );
}
