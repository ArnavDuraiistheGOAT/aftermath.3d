"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ScanLine, Calculator, Activity, ShieldAlert } from "lucide-react";

export default function MethodologyPage() {
  const [sqft, setSqft] = useState(1850);
  const [roofLossPct, setRoofLossPct] = useState(45);
  const [wallLossPct, setWallLossPct] = useState(30);
  const [deltaZ, setDeltaZ] = useState(-1.35);
  const [floodDepthM, setFloodDepthM] = useState(1.1);
  const [ratePerSqft, setRatePerSqft] = useState(115);

  // Step 1: Normalized structural damage ratio (0.0 to 1.0)
  const roofRatio = roofLossPct / 100;
  const wallRatio = wallLossPct / 100;
  const structuralRatio = roofRatio * 0.55 + wallRatio * 0.45;

  // Step 2: Elevation delta (ΔZ) & flood/surge adjustment factor
  const dzMagnitude = Math.abs(Math.min(0, deltaZ));
  const dzFactor = Math.min(0.25, dzMagnitude * 0.1);
  const floodFactor = Math.min(0.2, Math.max(0, floodDepthM) * 0.08);
  const effectiveDamageRatio = Math.min(1, structuralRatio + dzFactor + floodFactor);

  // Step 3: Triage priority & rounded repair quote ($100 steps)
  const priority =
    effectiveDamageRatio >= 0.65
      ? "CRITICAL"
      : effectiveDamageRatio >= 0.38
      ? "HIGH"
      : effectiveDamageRatio >= 0.15
      ? "MODERATE"
      : "LOW";

  const estimatedRepairUsd =
    Math.round((sqft * effectiveDamageRatio * ratePerSqft) / 100) * 100;

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
              Technical Documentation · Point Cloud & Cost Formulas
            </p>
            <h1 className="mt-1 text-2xl font-bold sm:text-3xl">
              How Calculations & 3D Point Clouds Work
            </h1>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-sm font-medium text-white hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Explorer
          </Link>
        </div>

        {/* 1. Point Cloud & Delta-Z Pipeline */}
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2 text-cyan-400">
            <ScanLine className="h-5 w-5" />
            <h2 className="text-xl font-semibold text-white">
              1. 3D Point Cloud Processing & $\Delta Z$ Change Detection
            </h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            LiDAR scans represent roofs, walls, brick piers, trees, and terrain as 3D points{" "}
            <span className="font-mono text-cyan-300">P = (x, y, z)</span>. Comparing a pre-event baseline scan
            against a post-event scan over the same building footprint isolates structural deformation:
          </p>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-white/10 bg-black/35 p-4">
              <div className="text-xs font-semibold text-cyan-300">1. REGISTRATION & FILTERING</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Pre- and post-event point clouds are aligned to a shared coordinate grid and filtered so building
                roof/wall returns are separated from ground and canopy points.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/35 p-4">
              <div className="text-xs font-semibold text-amber-300">2. VERTICAL DELTA ($\Delta Z$)</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                For each cell or roof/wall segment, elevation change is computed as{" "}
                <span className="font-mono text-slate-200">ΔZ = z_post - z_pre</span>. Missing roof planes or
                foundation settlement produce negative <span className="font-mono text-slate-200">ΔZ</span> values.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/35 p-4">
              <div className="text-xs font-semibold text-rose-300">3. POINT DENSITY & DAMAGE RATIOS</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Lost surface area and vertical drop map to normalized roof loss{" "}
                <span className="font-mono text-slate-200">r ∈ [0, 1]</span> and wall/structure loss{" "}
                <span className="font-mono text-slate-200">w ∈ [0, 1]</span>.
              </p>
            </div>
          </div>
        </section>

        {/* 2. Calculation Breakdown */}
        <section className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
            <div className="flex items-center gap-2 text-amber-400">
              <Activity className="h-5 w-5" />
              <h2 className="text-lg font-semibold text-white">2. Damage & Hazard Weighting</h2>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
              <div className="rounded-lg border border-white/10 bg-black/35 p-3 font-mono text-cyan-200">
                structuralRatio = (roofLoss * 0.55) + (wallLoss * 0.45)
              </div>
              <div className="rounded-lg border border-white/10 bg-black/35 p-3 font-mono text-amber-200">
                dzFactor = min(0.25, abs(min(0, ΔZ)) * 0.10)
              </div>
              <div className="rounded-lg border border-white/10 bg-black/35 p-3 font-mono text-sky-200">
                floodFactor = min(0.20, max(0, floodDepthM) * 0.08)
              </div>
              <p className="text-slate-400">
                Roof loss is weighted slightly higher for weather/vortex/ash exposure, while wall loss captures lateral
                shear, seismic cracking, or fire charring.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
            <div className="flex items-center gap-2 text-emerald-400">
              <ShieldAlert className="h-5 w-5" />
              <h2 className="text-lg font-semibold text-white">3. Repair Quote & Priority Tiers</h2>
            </div>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
              <div className="rounded-lg border border-white/10 bg-black/35 p-3 font-mono text-emerald-200">
                effectiveRatio = min(1.0, structuralRatio + dzFactor + floodFactor)
              </div>
              <div className="rounded-lg border border-white/10 bg-black/35 p-3 font-mono text-white">
                repairQuote = round((sqft * effectiveRatio * ratePerSqft) / 100) * 100
              </div>
              <p className="text-slate-400">
                Priority tiers assign <span className="font-semibold text-rose-400">CRITICAL</span> at{" "}
                <span className="font-mono text-slate-200">&gt;= 0.65</span>,{" "}
                <span className="font-semibold text-amber-400">HIGH</span> at{" "}
                <span className="font-mono text-slate-200">&gt;= 0.38</span>,{" "}
                <span className="font-semibold text-cyan-400">MODERATE</span> at{" "}
                <span className="font-mono text-slate-200">&gt;= 0.15</span>, and{" "}
                <span className="font-semibold text-emerald-400">LOW</span> below that.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Interactive Calculator */}
        <section className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2 text-cyan-400">
            <Calculator className="h-5 w-5" />
            <h2 className="text-xl font-semibold text-white">4. Interactive Formula Sandbox</h2>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_300px]">
            <div className="space-y-4 text-sm">
              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Structure Floor Area (sq ft)</span>
                  <span className="font-mono text-cyan-300">{sqft.toLocaleString()} sq ft</span>
                </div>
                <input
                  type="range"
                  min={700}
                  max={4500}
                  step={50}
                  value={sqft}
                  onChange={(e) => setSqft(+e.target.value)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Roof Loss (%)</span>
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
                  <span className="text-slate-300">Wall / Structural Loss (%)</span>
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
                  <span className="text-slate-300">Elevation Change $\Delta Z$ (m)</span>
                  <span className="font-mono text-rose-300">{deltaZ.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min={-3.5}
                  max={0}
                  step={0.05}
                  value={deltaZ}
                  onChange={(e) => setDeltaZ(+e.target.value)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Flood / Surge Depth (m)</span>
                  <span className="font-mono text-sky-300">{floodDepthM.toFixed(2)} m</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={0.05}
                  value={floodDepthM}
                  onChange={(e) => setFloodDepthM(+e.target.value)}
                  className="w-full"
                />
              </label>

              <label className="block">
                <div className="mb-1 flex justify-between">
                  <span className="text-slate-300">Rebuild Unit Rate ($ / sq ft)</span>
                  <span className="font-mono text-emerald-300">${ratePerSqft}/sq ft</span>
                </div>
                <input
                  type="range"
                  min={45}
                  max={240}
                  step={5}
                  value={ratePerSqft}
                  onChange={(e) => setRatePerSqft(+e.target.value)}
                  className="w-full"
                />
              </label>
            </div>

            <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-black/45 p-5">
              <div className="space-y-3">
                <div className="text-xs uppercase tracking-wider text-slate-400">Computed Output</div>
                <div className="text-3xl font-bold tabular-nums text-white">
                  ${estimatedRepairUsd.toLocaleString("en-US")}
                </div>
                <div className="inline-block rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-amber-300">
                  Priority: {priority}
                </div>
                <div className="space-y-1 border-t border-white/10 pt-3 font-mono text-xs text-slate-300">
                  <div>Structural: {(structuralRatio * 100).toFixed(1)}%</div>
                  <div>ΔZ Factor: +{(dzFactor * 100).toFixed(1)}%</div>
                  <div>Flood Factor: +{(floodFactor * 100).toFixed(1)}%</div>
                  <div>Effective: {(effectiveDamageRatio * 100).toFixed(1)}%</div>
                </div>
              </div>
              <p className="mt-4 text-xs leading-relaxed text-slate-400">
                Estimates are planning approximations for triage visualization and do not replace licensed structural
                engineering assessments.
              </p>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
