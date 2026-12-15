"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html, Edges } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Neighborhood, House, roofMesh, debrisField, lidarPoints } from "@/data/neighborhoodPacks";
import { HouseAnalysis, TIER_COLOR } from "@/lib/mlCostModel";
import { getHouseTextures } from "@/lib/houseTextures";

export type ViewMode = "mesh" | "heatmap" | "xray";

interface SceneProps {
  nbhd: Neighborhood;
  houses: House[];
  analysis: Map<string, HouseAnalysis>;
  viewMode: ViewMode;
  t: number;
  waterLevel: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  topIds: string[];
}

const WALL_TINT: Record<string, string> = {
  wood: "#ffffff",
  masonry: "#d6ccc2",
  concrete: "#cbd5e1",
  steel: "#94a3b8",
};

function tornadoPath(size: number, t: number): [number, number] {
  const x = -size * 0.95 + t * size * 1.9;
  const z = -size * 0.5 + t * size * 1.0 + Math.sin(t * Math.PI * 2.5) * (size * 0.18);
  return [x, z];
}

function TornadoSystem({ size, t, active }: { size: number; t: number; active: boolean }) {
  const vortexRef = useRef<THREE.Group>(null);
  const swirlRef = useRef<THREE.Points>(null);

  const swirlGeo = useMemo(() => {
    const count = 650;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const h = Math.random() * 32;
      const radius = 1.4 + (h / 32) * 9.5 + (Math.random() - 0.5) * 2.2;
      const angle = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = h;
      pos[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  useFrame((_, delta) => {
    if (!active) return;
    if (vortexRef.current) vortexRef.current.rotation.y += delta * 9.5;
    if (swirlRef.current) swirlRef.current.rotation.y -= delta * 13.0;
  });

  if (!active || t <= 0.01) return null;
  const [tx, tz] = tornadoPath(size, t);

  return (
    <group position={[tx, 0, tz]}>
      <group ref={vortexRef}>
        {/* Outer funnel cloud */}
        <mesh position={[0, 16, 0]}>
          <cylinderGeometry args={[10.5, 1.5, 32, 28, 1, true]} />
          <meshStandardMaterial
            color="#334155"
            transparent
            opacity={0.48}
            side={THREE.DoubleSide}
            roughness={1}
            depthWrite={false}
          />
        </mesh>
        {/* Inner condensed vortex */}
        <mesh position={[0, 16, 0]}>
          <cylinderGeometry args={[5.5, 0.75, 32, 20, 1, true]} />
          <meshStandardMaterial
            color="#0f172a"
            transparent
            opacity={0.72}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Ground touchdown dust collar */}
        <mesh position={[0, 0.4, 0]} rotation-x={Math.PI / 2}>
          <ringGeometry args={[1.2, 7.5, 28]} />
          <meshBasicMaterial color="#64748b" transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
      <points ref={swirlRef} geometry={swirlGeo}>
        <pointsMaterial color="#cbd5e1" size={0.45} transparent opacity={0.85} depthWrite={false} />
      </points>
    </group>
  );
}

function WildfireSystem({ size, t, active }: { size: number; t: number; active: boolean }) {
  const embersRef = useRef<THREE.Points>(null);
  const frontRef = useRef<THREE.Mesh>(null);

  const emberGeo = useMemo(() => {
    const count = 1100;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * size * 2.2;
      pos[i * 3 + 1] = Math.random() * 26;
      pos[i * 3 + 2] = (Math.random() - 0.5) * size * 2.2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [size]);

  useFrame(({ clock }, delta) => {
    if (!active || t <= 0.01) return;
    if (embersRef.current) {
      const attr = embersRef.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        let x = attr.getX(i) + Math.sin(clock.elapsedTime * 3 + i) * delta * 4.5;
        let y = attr.getY(i) + delta * (6 + t * 9);
        if (y > 26) y = 0.2;
        attr.setXY(i, x, y);
      }
      attr.needsUpdate = true;
    }
    if (frontRef.current) {
      frontRef.current.position.y = 0.6 + Math.sin(clock.elapsedTime * 12) * 0.25;
    }
  });

  if (!active || t <= 0.01) return null;
  const sweepX = -size * 1.1 + t * size * 2.2;

  return (
    <group>
      {/* Advancing ground fireline wall */}
      <mesh ref={frontRef} position={[sweepX, 0.6, 0]}>
        <boxGeometry args={[1.4, 1.5, size * 2.2]} />
        <meshBasicMaterial color="#f97316" transparent opacity={Math.min(0.65, t * 0.8)} depthWrite={false} />
      </mesh>
      <points ref={embersRef} geometry={emberGeo}>
        <pointsMaterial
          color="#fb923c"
          size={0.38}
          transparent
          opacity={Math.min(0.95, t * 1.25)}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </points>
    </group>
  );
}

function HurricaneRainSystem({ size, t, active }: { size: number; t: number; active: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const gust = Math.max(0.15, Math.sin(Math.min(1, Math.max(0, t)) * Math.PI));

  const geo = useMemo(() => {
    const count = 1200;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * size * 2.2;
      pos[i * 3 + 1] = Math.random() * 28;
      pos[i * 3 + 2] = (Math.random() - 0.5) * size * 2.2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [size]);

  useFrame((_, delta) => {
    if (!ref.current || !active || t <= 0.01) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const windSpeed = 20 + t * 18;
    const fallSpeed = 24 + t * 12;
    for (let i = 0; i < attr.count; i++) {
      let x = attr.getX(i) + delta * windSpeed;
      let y = attr.getY(i) - delta * fallSpeed;
      if (y < 0) y = 28;
      if (x > size * 1.1) x = -size * 1.1;
      attr.setXY(i, x, y);
    }
    attr.needsUpdate = true;
  });

  if (!active || t <= 0.01) return null;
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#bae6fd" size={0.24} transparent opacity={Math.min(0.85, gust * 0.78)} depthWrite={false} />
    </points>
  );
}

function House3D({
  h,
  a,
  hazard,
  nbhdSize,
  viewMode,
  t,
  selected,
  isTop,
  onSelect,
}: {
  h: House;
  a?: HouseAnalysis;
  hazard: string;
  nbhdSize: number;
  viewMode: ViewMode;
  t: number;
  selected: boolean;
  isTop: boolean;
  onSelect: () => void;
}) {
  const tex = useMemo(() => getHouseTextures(), []);
  const flameRef = useRef<THREE.Group>(null);
  const d = h.damage;

  const localT = useMemo(() => {
    if (hazard === "tornado") {
      const [tx, tz] = tornadoPath(nbhdSize, t);
      const dist = Math.hypot(h.x - tx, h.z - tz);
      const passProgress = Math.max(0, Math.min(1, t * 1.4 - dist / (nbhdSize * 2.0)));
      return Math.max(t * 0.3, passProgress);
    }
    return t;
  }, [hazard, nbhdSize, t, h.x, h.z]);

  const qt = Math.round(localT * 20) / 20;
  const pierH = h.material === "wood" ? 0.65 : 0.25;
  const wallH = h.wallH * (1 - 0.32 * d.wallLoss * qt);
  const porchDepth = h.d > 6 ? 1.55 : 0;
  const bodyDepth = Math.max(3, h.d - porchDepth);

  const severity = Math.min(1, d.wallLoss * 0.7 + d.roofLoss * 0.5);
  const impactProgress = Math.max(0, (qt - 0.2) / 0.8);
  const shiftX = hazard === "wildfire" ? 0 : severity * impactProgress * (hazard === "tornado" ? 0.75 : 0.45);
  const tiltZ = hazard === "wildfire" ? 0 : severity * impactProgress * (hazard === "tornado" ? -0.11 : -0.05);

  useFrame(({ clock }) => {
    if (flameRef.current) {
      flameRef.current.scale.y = 0.8 + Math.sin(clock.elapsedTime * 15 + h.x * 2) * 0.32;
    }
  });

  const roof = useMemo(() => {
    const m = roofMesh(h.w + 0.65, h.d + 0.7, h.roofRise, h.roofType, Math.min(1, d.roofLoss * qt * 1.15), 0.5);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    const uv = new Float32Array((m.positions.length / 3) * 2);
    for (let i = 0; i < m.positions.length; i += 3) {
      uv[(i / 3) * 2] = (m.positions[i] + h.w / 2) * 0.35;
      uv[(i / 3) * 2 + 1] = (m.positions[i + 2] + h.d / 2) * 0.35;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }, [h, qt, d.roofLoss]);

  const debris = useMemo(() => debrisField(h, 1), [h]);

  const { wall, roofColor, emissive, opacity } = useMemo(() => {
    const burn = d.burn * qt;
    let wallC = new THREE.Color(WALL_TINT[h.material] ?? "#ffffff")
      .lerp(new THREE.Color("#9c8f80"), d.wallLoss * qt * 0.45)
      .lerp(new THREE.Color("#181512"), burn * 0.92);
    let roofC = new THREE.Color("#ffffff")
      .lerp(new THREE.Color("#78716c"), d.roofLoss * qt * 0.4)
      .lerp(new THREE.Color("#141210"), burn * 0.95);
    let em =
      burn > 0.12 && qt > 0.1 && qt < 0.9
        ? new THREE.Color("#ea580c").multiplyScalar(burn * 0.5)
        : new THREE.Color("#000000");
    let op = 1;

    if (viewMode === "heatmap") {
      const c = new THREE.Color(qt < 0.05 || !a ? "#34D399" : TIER_COLOR[a.tier]);
      wallC = c.clone().multiplyScalar(0.8);
      roofC = c.clone();
      em = c.clone().multiplyScalar(0.35);
    } else if (viewMode === "xray") {
      wallC = new THREE.Color("#0b3a4a");
      roofC = new THREE.Color("#0e4f63");
      op = 0.28;
    }
    return { wall: wallC, roofColor: roofC, emissive: em, opacity: op };
  }, [viewMode, qt, a, h.material, d]);

  const mat = { transparent: opacity < 1, opacity, depthWrite: opacity === 1 };
  const boxH = pierH + h.wallH + h.roofRise + 1.2;
  const frontZ = -h.d / 2;
  const isBurning = hazard === "wildfire" && d.burn > 0.12 && qt > 0.12 && qt < 0.92 && viewMode === "mesh";

  return (
    <>
      <group
        position={[h.x, 0, h.z]}
        rotation-y={h.rot}
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        {/* Brick foundation piers */}
        {[-h.w * 0.4, 0, h.w * 0.4].map((px, i) =>
          [-h.d * 0.4, h.d * 0.4].map((pz, j) => (
            <mesh key={`${i}-${j}`} position={[px, pierH / 2, pz]} castShadow receiveShadow>
              <boxGeometry args={[0.48, pierH, 0.48]} />
              <meshStandardMaterial map={tex.brickMap} bumpMap={tex.brickBump} bumpScale={0.05} roughness={0.92} {...mat} />
            </mesh>
          ))
        )}

        {/* House superstructure */}
        <group position={[shiftX, pierH - severity * impactProgress * 0.12, 0]} rotation={[0, 0, tiltZ]}>
          <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
            <boxGeometry args={[h.w + 0.24, 0.18, h.d + 0.24]} />
            <meshStandardMaterial color="#5c4d3c" roughness={0.9} {...mat} />
          </mesh>

          <mesh position={[0, wallH / 2 + 0.15, porchDepth / 2]} castShadow receiveShadow>
            <boxGeometry args={[h.w, wallH, bodyDepth]} />
            <meshStandardMaterial
              map={h.material === "masonry" ? tex.brickMap : tex.clapboardMap}
              bumpMap={h.material === "masonry" ? tex.brickBump : tex.clapboardBump}
              bumpScale={0.05}
              color={wall}
              emissive={emissive}
              roughness={0.86}
              {...mat}
            />
          </mesh>

          {/* Corner trim */}
          {[-h.w / 2, h.w / 2].map((cx, idx) => (
            <mesh key={idx} position={[cx, wallH / 2 + 0.15, porchDepth / 2]}>
              <boxGeometry args={[0.14, wallH + 0.04, bodyDepth + 0.06]} />
              <meshStandardMaterial color="#f5f0e6" roughness={0.75} {...mat} />
            </mesh>
          ))}

          {/* Front porch columns & railing */}
          {porchDepth > 0 && (
            <>
              {[-h.w * 0.42, h.w * 0.42].map((cx, idx) => (
                <mesh key={idx} position={[cx, wallH / 2 + 0.12, frontZ + 0.18]} castShadow>
                  <cylinderGeometry args={[0.1, 0.12, wallH, 10]} />
                  <meshStandardMaterial color="#f5f0e6" roughness={0.75} {...mat} />
                </mesh>
              ))}
              <mesh position={[0, 0.68, frontZ + 0.18]}>
                <boxGeometry args={[h.w * 0.84, 0.07, 0.08]} />
                <meshStandardMaterial color="#f5f0e6" {...mat} />
              </mesh>
            </>
          )}
