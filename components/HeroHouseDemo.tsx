"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { debrisField, finalizeDamage, lidarPoints, roofMesh, House } from "@/data/neighborhoodPacks";
import { getHouseTextures } from "@/lib/houseTextures";

const BASE = { id: "hero-house", sqft: 1850, stories: 1, wallH: 3.1, roofRise: 2.5 };
const PIER_H = 0.8;

const HERO: House = {
  ...BASE,
  label: "5318 Jourdan Ave, New Orleans, LA 70117",
  x: 0,
  z: 0,
  w: 9.6,
  d: 11.6,
  rot: 0,
  roofType: "gable",
  material: "wood",
  yearBuilt: 1962,
  elevationM: 0.8,
  valueUsd: 340000,
  damage: finalizeDamage(BASE, { roofLoss: 0.54, wallLoss: 0.31, floodDepthM: 1.45, burn: 0 }),
};

const FINAL = { integrity: 62, dz: -1.4, quote: 48250 };

export function heroStats(t: number) {
  return {
    integrity: Math.round(100 - (100 - FINAL.integrity) * t),
    dz: +(FINAL.dz * t).toFixed(1),
    priority: t > 0.55 ? "#1 CRITICAL" : t > 0.15 ? "#1 ELEVATED" : "INTACT",
    quote: Math.round((FINAL.quote * t) / 50) * 50,
  };
}

function HurricaneRain({ t }: { t: number }) {
  const ref = useRef<THREE.Points>(null);
  const intensity = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);
  const geo = useMemo(() => {
    const count = 650;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 30;
      pos[i * 3 + 1] = Math.random() * 15;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((_, delta) => {
    if (!ref.current || intensity < 0.04) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      let x = attr.getX(i) + delta * (16 + t * 14);
      let y = attr.getY(i) - delta * (20 + t * 10);
      if (y < 0) y = 15;
      if (x > 15) x = -15;
      attr.setXY(i, x, y);
    }
    attr.needsUpdate = true;
  });

  if (intensity < 0.04) return null;
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#cbd5e1" size={0.14} transparent opacity={intensity * 0.78} depthWrite={false} />
    </points>
  );
}

function Roof({ t }: { t: number }) {
  const tex = useMemo(() => getHouseTextures(), []);
  const geo = useMemo(() => {
    const m = roofMesh(HERO.w + 0.75, HERO.d + 0.85, HERO.roofRise, "gable", t, 0.5);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    // Generate planar UVs so shingle texture maps cleanly across roof slopes
    const uv = new Float32Array((m.positions.length / 3) * 2);
    for (let i = 0; i < m.positions.length; i += 3) {
      uv[(i / 3) * 2] = (m.positions[i] + HERO.w / 2) * 0.35;
      uv[(i / 3) * 2 + 1] = (m.positions[i + 2] + HERO.d / 2) * 0.35;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }, [t]);

  return (
    <mesh geometry={geo} position={[0, HERO.wallH, 0]} castShadow receiveShadow>
      <meshStandardMaterial
        map={tex.shingleMap}
        bumpMap={tex.shingleBump}
        bumpScale={0.08}
        color={t > 0.45 ? "#9ca3af" : "#ffffff"}
        side={THREE.DoubleSide}
        roughness={0.85}
      />
    </mesh>
  );
}

function LidarCloud({ t }: { t: number }) {
  const geo = useMemo(() => {
    const raw = lidarPoints(HERO, 1.6);
    const n = raw.length / 4;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const cyan = new THREE.Color("#22D3EE");
    const amber = new THREE.Color("#F59E0B");
    const red = new THREE.Color("#EF4444");

    for (let i = 0; i < n; i++) {
      pos.set([raw[i * 4], raw[i * 4 + 1] + PIER_H, raw[i * 4 + 2]], i * 3);
      const v = raw[i * 4 + 3];
      const c = v < 0.4 ? cyan.clone().lerp(amber, v / 0.4) : amber.clone().lerp(red, (v - 0.4) / 0.6);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, []);

  return (
    <points geometry={geo}>
      <pointsMaterial
        size={0.18}
        vertexColors
        transparent
        opacity={Math.min(1, Math.max(0, (t - 0.25) * 1.4))}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function DetailedNewOrleansHouse({ t }: { t: number }) {
  const tex = useMemo(() => getHouseTextures(), []);
  const shiftFactor = Math.max(0, (t - 0.35) / 0.65);
  const lateralShiftX = shiftFactor * 0.42;
  const tiltZ = shiftFactor * -0.055;
  const frontZ = -HERO.d / 2;
  const porchDepth = 2.2;
  const bodyDepth = HERO.d - porchDepth;

  const pierPositions: [number, number][] = [
    [-4.2, -5.2], [0, -5.2], [4.2, -5.2],
    [-4.2, -1.8], [4.2, -1.8],
    [-4.2, 1.8], [4.2, 1.8],
    [-4.2, 5.2], [0, 5.2], [4.2, 5.2],
  ];

  const windowCoords: [number, number, number][] = [
    [-2.75, 1.75, frontZ + porchDepth - 0.03],
    [2.75, 1.75, frontZ + porchDepth - 0.03],
  ];

  return (
    <group>
      {/* Textured brick foundation piers */}
      {pierPositions.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, PIER_H / 2, pz]} castShadow receiveShadow>
          <boxGeometry args={[0.6, PIER_H, 0.6]} />
          <meshStandardMaterial map={tex.brickMap} bumpMap={tex.brickBump} bumpScale={0.06} roughness={0.92} />
        </mesh>
      ))}

      {/* Raised house structure */}
      <group position={[lateralShiftX, PIER_H - shiftFactor * 0.14, 0]} rotation={[0, shiftFactor * 0.03, tiltZ]}>
        {/* Timber subfloor & porch deck */}
        <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
          <boxGeometry args={[HERO.w + 0.35, 0.24, HERO.d + 0.35]} />
          <meshStandardMaterial color="#5c4d3c" roughness={0.9} />
        </mesh>

        {/* Clapboard exterior walls with bump relief */}
        <mesh position={[0, HERO.wallH / 2 + 0.2, porchDepth / 2]} castShadow receiveShadow>
          <boxGeometry args={[HERO.w, HERO.wallH, bodyDepth]} />
          <meshStandardMaterial
            map={tex.clapboardMap}
            bumpMap={tex.clapboardBump}
            bumpScale={0.05}
            color={t > 0.5 ? "#b8afa2" : "#ffffff"}
            roughness={0.85}
          />
        </mesh>

        {/* Corner trim boards & roofline fascia */}
        {[-HERO.w / 2, HERO.w / 2].map((cx, i) => (
          <mesh key={i} position={[cx, HERO.wallH / 2 + 0.2, porchDepth / 2]}>
            <boxGeometry args={[0.18, HERO.wallH + 0.05, bodyDepth + 0.08]} />
            <meshStandardMaterial color="#f5f0e6" roughness={0.75} />
          </mesh>
        ))}

        {/* Front porch columns & porch railing */}
        {[-4.4, -1.65, 1.65, 4.4].map((cx, i) => (
          <mesh key={i} position={[cx, HERO.wallH / 2 + 0.15, frontZ + 0.2]} castShadow>
            <cylinderGeometry args={[0.11, 0.15, HERO.wallH, 12]} />
            <meshStandardMaterial color="#f5f0e6" roughness={0.7} />
          </mesh>
        ))}
        {/* Porch handrails (left & right of stairs) */}
        {[-3.02, 3.02].map((rx, i) => (
          <group key={i} position={[rx, 0.72, frontZ + 0.2]}>
            <mesh>
              <boxGeometry args={[2.65, 0.08, 0.1]} />
              <meshStandardMaterial color="#f5f0e6" roughness={0.75} />
            </mesh>
            {[-1.0, -0.5, 0, 0.5, 1.0].map((bx, j) => (
              <mesh key={j} position={[bx, -0.26, 0]}>
                <boxGeometry args={[0.05, 0.5, 0.05]} />
                <meshStandardMaterial color="#e7e5e4" />
              </mesh>
            ))}
          </group>
        ))}

        {/* Wooden front steps */}
        {[0, 1, 2, 3].map((step) => (
          <mesh key={step} position={[0, -0.17 * step - 0.06, frontZ - 0.35 - step * 0.3]} castShadow receiveShadow>
            <boxGeometry args={[2.5, 0.15, 0.34]} />
            <meshStandardMaterial color="#6b5e50" roughness={0.92} />
          </mesh>
        ))}

        {/* Multi-pane colonial windows with forest-green louvered shutters */}
        {windowCoords.map(([wx, wy, wz], i) => (
          <group key={i} position={[wx, wy, wz]}>
            <mesh>
              <boxGeometry args={[1.35, 1.75, 0.08]} />
              <meshStandardMaterial
                map={tex.windowMap}
                color={t > 0.5 ? "#334155" : "#ffffff"}
                emissive={t > 0.5 ? "#000000" : "#1d4ed8"}
                emissiveIntensity={t > 0.5 ? 0 : 0.2}
                roughness={0.18}
                metalness={0.15}
              />
            </mesh>
            {/* Left & right shutters */}
            {[-0.86, 0.86].map((sx, sIdx) => (
              <mesh key={sIdx} position={[sx, 0, -0.02]}>
                <boxGeometry args={[0.34, 1.75, 0.06]} />
                <meshStandardMaterial color="#1e3a2f" roughness={0.8} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Side windows */}
        {[-1.4, 2.3].map((sz, i) => (
          <group key={`side-${i}`}>
            <mesh position={[-HERO.w / 2 - 0.03, 1.75, sz]}>
              <boxGeometry args={[0.08, 1.55, 1.2]} />
              <meshStandardMaterial map={tex.windowMap} color={t > 0.5 ? "#334155" : "#ffffff"} roughness={0.2} />
            </mesh>
            <mesh position={[HERO.w / 2 + 0.03, 1.75, sz]}>
              <boxGeometry args={[0.08, 1.55, 1.2]} />
              <meshStandardMaterial map={tex.windowMap} color={t > 0.5 ? "#334155" : "#ffffff"} roughness={0.2} />
            </mesh>
          </group>
        ))}

        {/* Panelled mahogany front door + brass handle + transom window */}
        <group position={[0, 1.35, frontZ + porchDepth - 0.03]}>
          <mesh>
            <boxGeometry args={[1.25, 2.55, 0.1]} />
            <meshStandardMaterial color="#f5f0e6" roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.15, -0.03]}>
            <boxGeometry args={[1.05, 2.15, 0.1]} />
            <meshStandardMaterial color="#4a2518" roughness={0.65} />
          </mesh>
          <mesh position={[0, 1.05, -0.03]}>
            <boxGeometry args={[1.05, 0.26, 0.1]} />
            <meshStandardMaterial map={tex.windowMap} roughness={0.2} />
          </mesh>
        </group>

        {/* Full-height brick chimney with crown */}
        <group position={[-3.0, HERO.wallH + HERO.roofRise * 0.55, 0.9]}>
          <mesh castShadow>
            <boxGeometry args={[0.9, 2.5, 0.9]} />
            <meshStandardMaterial map={tex.brickMap} bumpMap={tex.brickBump} bumpScale={0.06} roughness={0.92} />
          </mesh>
          <mesh position={[0, 1.3, 0]}>
            <boxGeometry args={[1.05, 0.16, 1.05]} />
            <meshStandardMaterial color="#9ca3af" roughness={0.9} />
          </mesh>
        </group>

        <Roof t={t} />
      </group>
    </group>
  );
}

function Scene({ t }: { t: number }) {
  const debris = useMemo(() => debrisField(HERO, 1), []);
  const floodHeight = 0.04 + Math.sin(Math.min(1, t) * Math.PI * 0.72) * 1.65;

  return (
    <>
      <hemisphereLight args={[t > 0.3 && t < 0.85 ? "#64748b" : "#cbd5e1", "#1a1f2b", 0.85]} />
      <directionalLight position={[9, 14, 7]} intensity={t > 0.3 && t < 0.85 ? 1.0 : 1.75} castShadow shadow-mapSize={[1024, 1024]} />

      {/* Lawn + concrete sidewalk + driveway */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[15, 48]} />
        <meshStandardMaterial color={t > 0.4 ? "#363b2e" : "#2d5a36"} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, -8.5]} receiveShadow>
        <planeGeometry args={[26, 2.2]} />
        <meshStandardMaterial color="#64748b" roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[5.9, 0.02, -3]} receiveShadow>
        <planeGeometry args={[2.6, 12]} />
        <meshStandardMaterial color="#4b5563" roughness={0.95} />
      </mesh>

      <DetailedNewOrleansHouse t={t} />

      {t > 0.12 &&
        debris.map((p, i) => (
          <mesh key={i} position={[p.x, p.y, p.z]} rotation={[0, p.ry, p.rz]} scale={[p.sx * t, p.sy, p.sz * t]} castShadow>
            <boxGeometry />
            <meshStandardMaterial color={i % 3 === 0 ? "#5c382e" : "#8a7a64"} roughness={1} />
          </mesh>
        ))}

      {/* Storm surge water */}
      <mesh rotation-x={-Math.PI / 2} position={[0, floodHeight, 0]}>
        <circleGeometry args={[14.5, 48]} />
        <meshStandardMaterial color="#0f5e6e" transparent opacity={Math.min(0.68, t * 0.78)} roughness={0.18} metalness={0.25} />
      </mesh>

      <HurricaneRain t={t} />
      <LidarCloud t={t} />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.5} scale={30} blur={2.4} far={8} />
    </>
  );
}

export default function HeroHouseDemo({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const t = value / 100;
  const s = heroStats(t);
  const critical = t > 0.55;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-[#0B0F19]/90 backdrop-blur-xl transition-colors ${
        critical ? "border-crimson/60 shadow-crimsonGlow" : "border-cyan/60 shadow-cyanGlow"
      }`}
    >
      <div className="h-[420px] w-full sm:h-[480px]">
        <Canvas shadows camera={{ position: [14.5, 8.8, -15.5], fov: 40 }} dpr={[1, 2]}>
          <color attach="background" args={["#0a1020"]} />
          <fog attach="fog" args={["#0a1020", 30, 62]} />
          <Scene t={t} />
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            autoRotate
            autoRotateSpeed={0.55}
            minPolarAngle={0.55}
            maxPolarAngle={1.45}
          />
        </Canvas>
      </div>

      <div className="pointer-events-none absolute left-3 top-3 grid gap-1.5 text-sm">
        <Badge label="Roof Integrity" value={`100% → ${s.integrity}%`} hot={critical} />
        <Badge label="ΔZ Loss" value={`${s.dz.toFixed(1)} m`} hot={critical} />
        <Badge label="CV Priority" value={s.priority} hot={critical} />
        <Badge label="ML Repair Quote" value={`$${s.quote.toLocaleString("en-US")}`} hot={critical} />
      </div>

      <div className="pointer-events-none absolute right-3 top-3 flex flex-col items-end gap-1">
        <div className="rounded-md border border-white/10 bg-black/55 px-2.5 py-1 text-xs font-medium text-slate-200">
          5318 Jourdan Ave · Lower Ninth Ward, LA
        </div>
        <div className="rounded-md border border-white/10 bg-black/40 px-2 py-0.5 text-[11px] text-slate-400">
          {t < 0.15
            ? "Pre-storm baseline · drag slider to simulate"
            : t < 0.75
            ? "Hurricane surge & wind impact in progress"
            : "Aftermath · LiDAR ΔZ segmentation live"}
        </div>
      </div>

      <div className="border-t border-white/10 px-4 pb-4 pt-3">
        <div className="mb-1 flex justify-between text-xs text-slate-400">
          <span>Before Storm</span>
          <span className="font-medium text-slate-200">{value}%</span>
          <span>After Impact</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={value}
          onChange={(e) => onChange(+e.target.value)}
          aria-label="Before storm to after impact"
          className="h-2 w-full cursor-ew-resize"
        />
      </div>
    </div>
  );
}

function Badge({ label, value, hot }: { label: string; value: string; hot: boolean }) {
  return (
    <div
      className={`rounded-md border px-2.5 py-1 backdrop-blur ${
        hot ? "border-crimson/50 bg-crimson/15" : "border-cyan/40 bg-black/45"
      }`}
    >
      <span className="text-slate-400">{label}: </span>
      <span className="font-semibold tabular-nums text-white">{value}</span>
    </div>
  );
}
