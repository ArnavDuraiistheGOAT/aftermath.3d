"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ScanLine, Layers, Calculator, Globe } from "lucide-react";

export default function MethodologyPage() {
  const [sqft, setSqft] = useState(1850);
  const [roofLossPct, setRoofLossPct] = useState(45);
  const [wallLossPct, setWallLossPct] = useState(30);
  const [deltaZ, setDeltaZ] = useState(-1.35);
  const [ratePerSqft, setRatePerSqft] = useState(115);

  const avgDamageRatio = (roofLossPct + wallLossPct) / 200;
  const elevationPenalty = Math.min(0.35, Math.abs(deltaZ) * 0.12);
  const estimatedCost = Math.round((sqft * (avgDamageRatio + elevationPenalty) * ratePerSqft) / 100) * 100;
  const severityLabel =
    avgDamageRatio + elevationPenalty >= 0.55
      ? "CRITICAL"
      : avgDamageRatio + elevationPenalty >= 0.3
      ? "HIGH"
      : "MODERATE";

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
              Technical Architecture & Point Cloud Pipeline
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">How Aftermath 3D Works</h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-sm font-medium text-white hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Explorer
          </Link>
        </div>

        {/* 1. How 3D LiDAR Point Clouds Work */}
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2 text-cyan-400">
            <ScanLine className="h-5 w-5" />
            <h2 className="text-xl font-semibold text-white">1. 3D Point Cloud & Change Detection ($\Delta Z$)</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            Instead of relying only on 2D photos, 3D LiDAR scans represent roofs, walls, brick piers, trees, and
            terrain as millions of 3D coordinates $(x, y, z)$. By comparing a pre-event baseline scan against a
            post-event scan of the same parcel, the pipeline isolates physical structural change:
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-black/35 p-4">
              <div className="text-xs font-semibold text-cyan-300">STEP A · ALIGNMENT & DENOISING</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Point clouds are aligned to a shared coordinate datum and filtered to separate ground returns,
                vegetation points, and airborne debris from structural surfaces.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/35 p-4">
              <div className="text-xs font-semibold text-amber-300">STEP B · VERTICAL & SHAPE DELTA ($\Delta Z$)</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Missing roof planes, collapsed walls, or foundation settlement show up as negative elevation change
                ($\Delta Z = z_{\text{after}} - z_{\text{before}}$) or missing point density over the building footprint.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/35 p-4">
              <div className="text-xs font-semibold text-rose-300">STEP C · TRIAGE CLASSIFICATION</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Each structure is scored by roof loss, wall/foundation shift, and elevation drop so emergency crews
                and inspectors can prioritize high-risk homes first.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Globe-to-Neighborhood Navigation & Hazard Engine */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
            <div className="flex items-center gap-2 text-emerald-400">
              <Globe className="h-5 w-5" />
              <h2 className="text-lg font-semibold text-white">2. Globe-to-Neighborhood Navigation</h2>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Clicking a marker or landmass on the 3D globe maps spherical coordinates $(\text{lat}, \text{lon})$ to
              the nearest monitored country and neighborhood corridor, loading local structural profiles, water/hazard
              layers, and per-house inspection data.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
            <div className="flex items-center gap-2 text-orange-400">
              <Layers className="h-5 w-5" />
              <h2 className="text-lg font-semibold text-white">3. Hazard-Specific 3D Simulation</h2>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
              Dragging the timeline slider synchronizes visual hazard physics with structural state: hurricane rain and
              surge waves, tornado vortex pathing and roof/tree impact, wildfire embers and charring, and earthquake/flood
              elevation shifts.
            </p>
          </div>
        </section>

        {/* 3. Interactive Cost & Point-Cloud Delta Calculator */}
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2 text-amber-400">
            <Calculator className="h-5 w-5" />
            <h2 className="text-xl font-semibold text-white">4. Interactive Repair Cost & $\Delta Z$ Estimator</h2>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_280px]">
            <div className="space-y-4 text-sm">
              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Floor Area (sq ft)</span>
                  <span className="font-mono text-cyan-300">{sqft.toLocaleString()} sq ft</span>
                </div>
                <input
                  type="range"
                  min={800}
                  max={4000}
                  step={50}
                  value={sqft}
                  onChange={(e) => setSqft(+e.target.value)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Roof Damage from Point Cloud (%)</span>
                  <span className="font-mono text-amber-300">{roofLossPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={roofLossPct}
                  onChange={(e) => setRoofLossPct(+e.target.value)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Wall / Foundation Damage (%)</span>
                  <span className="font-mono text-amber-300">{wallLossPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={wallLossPct}
                  onChange={(e) => setWallLossPct(+e.target.value)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Mean Elevation Change $\Delta Z$ (m)</span>
                  <span className="font-mono text-rose-300">{deltaZ.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min={-3}
                  max={0}
                  step={0.05}
                  value={deltaZ}
                  onChange={(e) => setDeltaZ(+e.target.value)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Regional Rebuild Unit Rate ($ / sq ft)</span>
                  <span className="font-mono text-emerald-300">${ratePerSqft}/sq ft</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={220}
                  step={5}
                  value={ratePerSqft}
                  onChange={(e) => setRatePerSqft(+e.target.value)}
                  className="w-full"
                />
              </label>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-black/45 p-5">
              <div>
                <div className="text-xs uppercase tracking-wider text-slate-400">Estimated Repair Quote</div>
                <div className="mt-2 text-3xl font-bold tabular-nums text-white">
                  ${estimatedCost.toLocaleString("en-US")}
                </div>
                <div className="mt-2 inline-block rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  Priority: {severityLabel}
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                Planning estimate combining structural area ratio, elevation shift $\Delta Z$, and regional repair
                rates; final engineering quotes require on-site structural inspection.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
