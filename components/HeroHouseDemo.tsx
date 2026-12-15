"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { debrisField, finalizeDamage, lidarPoints, roofMesh, House } from "@/data/neighborhoodPacks";

const BASE = { id: "hero-house", sqft: 1850, stories: 1, wallH: 3.1, roofRise: 2.5 };
const PIER_H = 0.75;

const HERO: House = {
  ...BASE,
  label: "5318 Jourdan Ave, New Orleans, LA 70117",
  x: 0,
  z: 0,
  w: 9.5,
  d: 11.5,
  rot: 0,
  roofType: "gable",
  material: "wood",
  yearBuilt: 1962,
  elevationM: 0.75,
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

function StormParticles({ t }: { t: number }) {
  const ref = useRef<THREE.Points>(null);
  const intensity = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI); // peaks mid-storm as slider moves
  const geo = useMemo(() => {
    const count = 450;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 28;
      pos[i * 3 + 1] = Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((_, delta) => {
    if (!ref.current || intensity < 0.05) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < attr.count; i++) {
      let x = attr.getX(i) + delta * (14 + t * 12);
      let y = attr.getY(i) - delta * (18 + t * 10);
      if (y < 0) y = 14;
      if (x > 14) x = -14;
      attr.setXY(i, x, y);
    }
    attr.needsUpdate = true;
  });

  if (intensity < 0.05) return null;
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#bae6fd" size={0.14} transparent opacity={intensity * 0.75} depthWrite={false} />
    </points>
  );
}

function Roof({ t }: { t: number }) {
  const geo = useMemo(() => {
    // Overhang eaves (+0.7m width, +0.8m depth) for authentic shotgun/bungalow roofline
    const m = roofMesh(HERO.w + 0.7, HERO.d + 0.8, HERO.roofRise, "gable", t, 0.5);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    g.computeVertexNormals();
    return g;
  }, [t]);

  return (
    <mesh geometry={geo} position={[0, HERO.wallH, 0]} castShadow>
      <meshStandardMaterial
        color={t > 0.4 ? "#4b423f" : "#5c382e"}
        flatShading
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

function NewOrleansHouse({ t }: { t: number }) {
  // Subtle structural foundation shift & tilt when storm surge peaks (t > 0.35)
  const shiftFactor = Math.max(0, (t - 0.35) / 0.65);
  const lateralShiftX = shiftFactor * 0.42;
  const tiltZ = shiftFactor * -0.055;
  const frontZ = -HERO.d / 2;
  const porchDepth = 2.1;
  const bodyDepth = HERO.d - porchDepth;

  const pierPositions: [number, number][] = [
    [-4.1, -5.1], [0, -5.1], [4.1, -5.1],
    [-4.1, -1.8], [4.1, -1.8],
    [-4.1, 1.8], [4.1, 1.8],
    [-4.1, 5.1], [0, 5.1], [4.1, 5.1],
  ];

  const windowCoords: [number, number, number][] = [
    [-2.7, 1.75, frontZ + porchDepth - 0.03],
    [2.7, 1.75, frontZ + porchDepth - 0.03],
  ];

  const sideWindowZ = [-1.5, 2.3];

  return (
    <group>
      {/* Brick foundation piers (stay anchored in ground) */}
      {pierPositions.map(([px, pz], idx) => (
        <mesh key={idx} position={[px, PIER_H / 2, pz]} castShadow receiveShadow>
          <boxGeometry args={[0.55, PIER_H, 0.55]} />
          <meshStandardMaterial color="#7c3f32" roughness={0.95} />
        </mesh>
      ))}

      {/* Raised house structure (shifts slightly off piers under surge load) */}
      <group position={[lateralShiftX, PIER_H - shiftFactor * 0.14, 0]} rotation={[0, shiftFactor * 0.03, tiltZ]}>
        {/* Subfloor deck & front porch platform */}
        <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
          <boxGeometry args={[HERO.w + 0.3, 0.24, HERO.d + 0.3]} />
          <meshStandardMaterial color={t > 0.5 ? "#57534e" : "#786c5e"} roughness={0.9} />
        </mesh>

        {/* Main clapboard body (recessed behind front porch) */}
        <mesh position={[0, HERO.wallH / 2 + 0.2, porchDepth / 2]} castShadow receiveShadow>
          <boxGeometry args={[HERO.w, HERO.wallH, bodyDepth]} />
          <meshStandardMaterial color={t > 0.5 ? "#9c9182" : "#dfd5c0"} roughness={0.88} />
        </mesh>

        {/* Horizontal trim & water-line stain */}
        <mesh position={[0, 0.55, porchDepth / 2]}>
          <boxGeometry args={[HERO.w + 0.08, 0.45, bodyDepth + 0.08]} />
          <meshStandardMaterial color={t > 0.35 ? "#44403c" : "#cfc3ae"} roughness={0.95} />
        </mesh>

        {/* Front porch columns & railing */}
        {[-4.3, -1.6, 1.6, 4.3].map((cx, i) => (
          <mesh key={i} position={[cx, HERO.wallH / 2 + 0.15, frontZ + 0.2]} castShadow>
            <cylinderGeometry args={[0.12, 0.15, HERO.wallH, 10]} />
            <meshStandardMaterial color={t > 0.5 ? "#a8a29e" : "#f5f0e6"} roughness={0.7} />
          </mesh>
        ))}

        {/* Porch wooden steps */}
        {[0, 1, 2].map((step) => (
          <mesh key={step} position={[0, -0.18 * step - 0.08, frontZ - 0.35 - step * 0.32]} castShadow receiveShadow>
            <boxGeometry args={[2.4, 0.16, 0.36]} />
            <meshStandardMaterial color="#6b5e50" roughness={0.95} />
          </mesh>
        ))}

        {/* Recessed front windows with frames */}
        {windowCoords.map(([wx, wy, wz], i) => (
          <group key={i} position={[wx, wy, wz]}>
            <mesh>
              <boxGeometry args={[1.45, 1.65, 0.1]} />
              <meshStandardMaterial color="#f5f0e6" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0, -0.03]}>
              <boxGeometry args={[1.2, 1.4, 0.08]} />
              <meshStandardMaterial
                color={t > 0.45 ? "#1e293b" : "#38bdf8"}
                emissive={t > 0.45 ? "#000000" : "#0284c7"}
                emissiveIntensity={t > 0.45 ? 0 : 0.22}
                roughness={0.2}
              />
            </mesh>
          </group>
        ))}

        {/* Side windows */}
        {sideWindowZ.map((sz, i) => (
          <group key={`side-${i}`}>
            <mesh position={[-HERO.w / 2 - 0.03, 1.75, sz]}>
              <boxGeometry args={[0.08, 1.4, 1.15]} />
              <meshStandardMaterial color={t > 0.45 ? "#1e293b" : "#38bdf8"} roughness={0.25} />
            </mesh>
            <mesh position={[HERO.w / 2 + 0.03, 1.75, sz]}>
              <boxGeometry args={[0.08, 1.4, 1.15]} />
              <meshStandardMaterial color={t > 0.45 ? "#1e293b" : "#38bdf8"} roughness={0.25} />
            </mesh>
          </group>
        ))}

        {/* Front wooden door */}
        <mesh position={[0, 1.3, frontZ + porchDepth - 0.03]}>
          <boxGeometry args={[1.15, 2.3, 0.12]} />
          <meshStandardMaterial color="#4a2c1d" roughness={0.8} />
        </mesh>

        {/* Brick chimney */}
        <mesh position={[-2.9, HERO.wallH + HERO.roofRise * 0.65, 0.8]} castShadow>
          <boxGeometry args={[0.85, 2.2, 0.85]} />
          <meshStandardMaterial color="#7c3f32" roughness={0.95} />
        </mesh>

        <Roof t={t} />
      </group>
    </group>
  );
}

function Scene({ t }: { t: number }) {
  const debris = useMemo(() => debrisField(HERO, 1), []);
  // Water rises sharply mid-storm and settles to residual flood depth
  const floodHeight = 0.04 + Math.sin(Math.min(1, t) * Math.PI * 0.72) * 1.65;

  return (
    <>
      <hemisphereLight args={[t > 0.3 && t < 0.85 ? "#64748b" : "#bcd4ff", "#1a1f2b", 0.75]} />
      <directionalLight position={[9, 14, 7]} intensity={t > 0.3 && t < 0.85 ? 1.0 : 1.65} castShadow shadow-mapSize={[1024, 1024]} />

      {/* Lawn + concrete sidewalk & driveway */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[15, 48]} />
        <meshStandardMaterial color={t > 0.4 ? "#363b2e" : "#2f5d3a"} roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.02, -8.4]} receiveShadow>
        <planeGeometry args={[26, 2.2]} />
        <meshStandardMaterial color="#64748b" roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[5.8, 0.02, -3]} receiveShadow>
        <planeGeometry args={[2.6, 12]} />
        <meshStandardMaterial color="#4b5563" roughness={0.95} />
      </mesh>

      <NewOrleansHouse t={t} />

      {/* Scattered storm debris */}
      {t > 0.12 &&
        debris.map((p, i) => (
          <mesh
            key={i}
            position={[p.x, p.y, p.z]}
            rotation={[0, p.ry, p.rz]}
            scale={[p.sx * t, p.sy, p.sz * t]}
            castShadow
          >
            <boxGeometry />
            <meshStandardMaterial color={i % 3 === 0 ? "#5c382e" : "#8a7a64"} roughness={1} />
          </mesh>
        ))}

      {/* Rising storm surge water */}
      <mesh rotation-x={-Math.PI / 2} position={[0, floodHeight, 0]}>
        <circleGeometry args={[14.5, 48]} />
        <meshStandardMaterial color="#0f5e6e" transparent opacity={Math.min(0.68, t * 0.78)} roughness={0.18} metalness={0.25} />
      </mesh>

      <StormParticles t={t} />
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

      {/* Live HUD */}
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
