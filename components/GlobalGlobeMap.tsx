"use client";

import { useMemo, useState } from "react";
import { Canvas, ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Html, Line } from "@react-three/drei";
import * as THREE from "three";
import {
  GLOBAL_REGIONS,
  GlobalRegion,
  findNearestRegion,
  latLonToVector3,
  vector3ToLatLon,
} from "@/data/globalDisasters";

interface GlobeProps {
  selectedRegionId: string;
  onSelectRegion: (region: GlobalRegion) => void;
}

const GLOBE_RADIUS = 6.5;

function createEarthTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Deep ocean gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#071326");
  grad.addColorStop(0.5, "#0b2240");
  grad.addColorStop(1, "#071326");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Latitude & longitude graticule lines
  ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
  ctx.lineWidth = 1;
  for (let lon = -180; lon <= 180; lon += 30) {
    const x = ((lon + 180) / 360) * 1024;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Stylized continent landmasses so judges can orient immediately
  const drawLand = (pts: [number, number][]) => {
    ctx.fillStyle = "#1e3a2f";
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    pts.forEach(([lon, lat], idx) => {
      const px = ((lon + 180) / 360) * 1024;
      const py = ((90 - lat) / 180) * 512;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  // North America
  drawLand([[-165, 65], [-135, 60], [-125, 48], [-118, 32], [-105, 20], [-82, 25], [-75, 44], [-60, 48], [-95, 70]]);
  // South America
  drawLand([[-81, 10], [-75, -2], [-73, -18], [-71, -53], [-52, -33], [-36, -6], [-50, 2]]);
  // Europe & Africa
  drawLand([[-10, 36], [5, 44], [28, 42], [35, 60], [15, 70], [-8, 56]]);
  drawLand([[-17, 15], [10, 36], [34, 31], [50, 12], [40, -12], [28, -33], [15, -24], [8, 4]]);
  // Asia & Oceania
  drawLand([[36, 38], [65, 65], [135, 68], [160, 58], [140, 35], [120, 22], [104, 2], [78, 10], [60, 25]]);
  drawLand([[114, -22], [135, -12], [152, -26], [147, -39], [130, -34]]);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function GlobeScene({ selectedRegionId, onSelectRegion }: GlobeProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const earthTex = useMemo(() => createEarthTexture(), []);

  const handleGlobeClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const { x, y, z } = e.point;
    const { lat, lon } = vector3ToLatLon(x, y, z);
    onSelectRegion(findNearestRegion(lat, lon));
  };

  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[14, 10, 12]} intensity={1.6} color="#e0f2fe" />
      <pointLight position={[-12, -8, -10]} intensity={0.6} color="#38bdf8" />

      {/* Earth sphere */}
      <mesh onClick={handleGlobeClick}>
        <sphereGeometry args={[GLOBE_RADIUS, 64, 64]} />
        <meshStandardMaterial map={earthTex} roughness={0.75} metalness={0.1} />
      </mesh>

      {/* Subtle atmospheric rim */}
      <mesh>
        <sphereGeometry args={[GLOBE_RADIUS * 1.03, 48, 48]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.08} wireframe />
      </mesh>

      {/* Disaster hotspot markers */}
      {GLOBAL_REGIONS.map((reg) => {
        const [x, y, z] = latLonToVector3(reg.lat, reg.lon, GLOBE_RADIUS);
        const [tx, ty, tz] = latLonToVector3(reg.lat, reg.lon, GLOBE_RADIUS + 0.55);
        const isSelected = reg.id === selectedRegionId;
        const isHovered = reg.id === hoveredId;

        return (
          <group key={reg.id}>
            <Line
              points={[[x, y, z], [tx, ty, tz]]}
              color={isSelected ? "#ffffff" : reg.accentColor}
              lineWidth={isSelected ? 2.5 : 1.3}
            />
            <mesh
              position={[tx, ty, tz]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectRegion(reg);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                setHoveredId(reg.id);
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                setHoveredId(null);
                document.body.style.cursor = "auto";
              }}
            >
              <sphereGeometry args={[isSelected || isHovered ? 0.24 : 0.17, 16, 16]} />
              <meshStandardMaterial
                color={reg.accentColor}
                emissive={reg.accentColor}
                emissiveIntensity={isSelected ? 0.9 : 0.45}
              />
            </mesh>

            {(isSelected || isHovered) && (
              <Html position={[tx, ty + 0.35, tz]} center distanceFactor={18}>
                <div className="whitespace-nowrap rounded-lg border border-white/20 bg-slate-950/90 px-2.5 py-1 text-xs text-white shadow-xl">
                  <div className="font-semibold">{reg.country} · {reg.city}</div>
                  <div className="text-[11px] text-cyan-300">{reg.eventTitle} ({reg.year})</div>
                </div>
              </Html>
            )}
          </group>
        );
      })}

      <OrbitControls enableDamping enablePan={false} minDistance={9.5} maxDistance={22} />
    </>
  );
}

export default function GlobalGlobeMap({ selectedRegionId, onSelectRegion }: GlobeProps) {
  const activeRegion = GLOBAL_REGIONS.find((r) => r.id === selectedRegionId) ?? GLOBAL_REGIONS[0];

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="relative h-[430px] overflow-hidden rounded-2xl border border-white/10 bg-[#050a14]">
        <Canvas camera={{ position: [0, 4, 15.5], fov: 42 }}>
          <color attach="background" args={["#050a14"]} />
          <GlobeScene selectedRegionId={selectedRegionId} onSelectRegion={onSelectRegion} />
        </Canvas>
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-md border border-white/10 bg-black/60 px-2.5 py-1 text-xs text-slate-300">
          Drag globe to rotate · click a pin or landmass to jump to that country & neighborhood
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-slate-900/70 p-4">
        <div className="space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
            Selected Global Corridor
          </div>
          <h3 className="text-lg font-bold text-white">
            {activeRegion.neighborhood}
          </h3>
          <p className="text-sm text-slate-300">
            {activeRegion.city}, <span className="font-medium text-white">{activeRegion.country}</span> ·{" "}
            <span className="text-slate-400">{activeRegion.lat.toFixed(2)}°, {activeRegion.lon.toFixed(2)}°</span>
          </p>
          <div className="inline-block rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-xs text-amber-300">
            {activeRegion.eventTitle} ({activeRegion.year}) · {activeRegion.severity}
          </div>
          <p className="text-xs leading-relaxed text-slate-400">{activeRegion.summary}</p>
        </div>

        <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3">
          <div className="text-xs text-slate-400">Jump to Country / Hazard:</div>
          <div className="flex flex-wrap gap-1.5">
            {GLOBAL_REGIONS.map((reg) => (
              <button
                key={reg.id}
                onClick={() => onSelectRegion(reg)}
                className={`rounded-md px-2 py-1 text-xs transition ${
                  reg.id === activeRegion.id
                    ? "bg-cyan-400 font-semibold text-slate-950"
                    : "bg-white/5 text-slate-300 hover:bg-white/10"
                }`}
              >
                {reg.country.slice(0, 3).toUpperCase()} · {reg.hazard.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
