"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Html, Edges } from "@react-three/drei";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Neighborhood, House, roofMesh, debrisField, lidarPoints } from "@/data/neighborhoodPacks";
import { HouseAnalysis, TIER_COLOR } from "@/lib/mlCostModel";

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

const WALL: Record<string, string> = {
  wood: "#dfd5c0",
  masonry: "#b9ada0",
  concrete: "#9ca3af",
  steel: "#94a3b8",
};

function StormEffects({ size, t, active }: { size: number; t: number; active: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const gust = Math.sin(Math.min(1, Math.max(0, t)) * Math.PI);

  const geo = useMemo(() => {
    const count = 900;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * size * 2;
      pos[i * 3 + 1] = Math.random() * 26;
      pos[i * 3 + 2] = (Math.random() - 0.5) * size * 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, [size]);

  useFrame((_, delta) => {
    if (!ref.current || !active || gust < 0.05) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const bound = size;
    for (let i = 0; i < attr.count; i++) {
      let x = attr.getX(i) + delta * (18 + t * 14);
      let y = attr.getY(i) - delta * (22 + t * 10);
      if (y < 0) y = 26;
      if (x > bound) x = -bound;
      attr.setXY(i, x, y);
    }
    attr.needsUpdate = true;
  });

  if (!active || gust < 0.05) return null;
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial color="#cbd5e1" size={0.22} transparent opacity={gust * 0.65} depthWrite={false} />
    </points>
  );
}

function House3D({
  h,
  a,
  viewMode,
  t,
  selected,
  isTop,
  onSelect,
}: {
  h: House;
  a?: HouseAnalysis;
  viewMode: ViewMode;
  t: number;
  selected: boolean;
  isTop: boolean;
  onSelect: () => void;
}) {
  const d = h.damage;
  const qt = Math.round(t * 20) / 20;
  const pierH = h.material === "wood" ? 0.65 : 0.25;
  const wallH = h.wallH * (1 - 0.3 * d.wallLoss * qt);
  const porchDepth = h.d > 6 ? 1.5 : 0;
  const bodyDepth = Math.max(3, h.d - porchDepth);

  // Structural foundation shift as the disaster bar increases
  const severity = Math.min(1, d.wallLoss * 0.7 + d.roofLoss * 0.5);
  const impactProgress = Math.max(0, (qt - 0.3) / 0.7);
  const shiftX = severity * impactProgress * 0.45;
  const tiltZ = severity * impactProgress * -0.05;

  const roof = useMemo(() => {
    const m = roofMesh(h.w + 0.55, h.d + 0.6, h.roofRise, h.roofType, Math.min(1, d.roofLoss * qt * 1.15), 0.5);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(m.positions, 3));
    g.setIndex(new THREE.BufferAttribute(m.indices, 1));
    g.computeVertexNormals();
    return g;
  }, [h, qt, d.roofLoss]);

  const debris = useMemo(() => debrisField(h, 1), [h]);

  const { wall, roofColor, emissive, opacity } = useMemo(() => {
    const burn = d.burn * qt;
    let wallC = new THREE.Color(WALL[h.material])
      .lerp(new THREE.Color("#7c6f5f"), d.wallLoss * qt * 0.55)
      .lerp(new THREE.Color("#1c1917"), burn);
    let roofC = new THREE.Color(h.material === "steel" ? "#64748b" : "#5c382e").lerp(
      new THREE.Color("#1c1917"),
      burn * 0.9 + d.roofLoss * qt * 0.25
    );
    let em = new THREE.Color("#000000");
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
        {/* Raised brick foundation piers */}
        {[-h.w * 0.4, 0, h.w * 0.4].map((px, i) =>
          [-h.d * 0.4, h.d * 0.4].map((pz, j) => (
            <mesh key={`${i}-${j}`} position={[px, pierH / 2, pz]} castShadow receiveShadow>
              <boxGeometry args={[0.45, pierH, 0.45]} />
              <meshStandardMaterial color="#7c3f32" roughness={0.95} {...mat} />
            </mesh>
          ))
        )}

        {/* House superstructure (shifts/tilts when disaster hits) */}
        <group position={[shiftX, pierH - severity * impactProgress * 0.12, 0]} rotation={[0, 0, tiltZ]}>
          {/* Floor deck / porch platform */}
          <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
            <boxGeometry args={[h.w + 0.2, 0.18, h.d + 0.2]} />
            <meshStandardMaterial color="#6b5e50" roughness={0.9} {...mat} />
          </mesh>

          {/* Main house body */}
          <mesh position={[0, wallH / 2 + 0.15, porchDepth / 2]} castShadow receiveShadow>
            <boxGeometry args={[h.w, wallH, bodyDepth]} />
            <meshStandardMaterial color={wall} emissive={emissive} roughness={0.88} {...mat} />
          </mesh>

          {/* Front porch columns */}
          {porchDepth > 0 &&
            [-h.w * 0.42, h.w * 0.42].map((cx, idx) => (
              <mesh key={idx} position={[cx, wallH / 2 + 0.12, frontZ + 0.18]} castShadow>
                <cylinderGeometry args={[0.1, 0.12, wallH, 8]} />
                <meshStandardMaterial color="#e7e5e4" roughness={0.75} {...mat} />
              </mesh>
            ))}

          {/* Front door & recessed windows */}
          {h.stories > 0 && (
            <>
              <mesh position={[0, 1.15, frontZ + porchDepth - 0.03]}>
                <boxGeometry args={[0.95, 2.05, 0.08]} />
                <meshStandardMaterial color="#4a2c1d" {...mat} />
              </mesh>
              {[-h.w * 0.28, h.w * 0.28].map((wx, idx) => (
                <mesh key={idx} position={[wx, 1.5, frontZ + porchDepth - 0.03]}>
                  <boxGeometry args={[1.05, 1.3, 0.08]} />
                  <meshStandardMaterial
                    color={qt > 0.45 ? "#1e293b" : "#38bdf8"}
                    emissive={viewMode === "mesh" && qt <= 0.45 ? "#0284c7" : "#000000"}
                    emissiveIntensity={0.18}
                    {...mat}
                  />
                </mesh>
              ))}
            </>
          )}

          {/* Overhanging pitched roof */}
          <mesh geometry={roof} position={[0, wallH + 0.15, 0]} castShadow>
            <meshStandardMaterial
              color={roofColor}
              emissive={emissive}
              flatShading
              side={THREE.DoubleSide}
              roughness={0.85}
              {...mat}
            />
          </mesh>
        </group>

        {selected && (
          <mesh position={[0, boxH / 2, 0]}>
            <boxGeometry args={[h.w + 2.5, boxH, h.d + 2.5]} />
            <meshBasicMaterial transparent opacity={0.06} color="#22D3EE" depthWrite={false} />
            <Edges color="#22D3EE" />
          </mesh>
        )}

        {isTop && a && (
          <Html position={[0, boxH + 1.1, 0]} center distanceFactor={55} zIndexRange={[20, 0]}>
            <div className="rounded-full border border-crimson bg-crimson/90 px-2 py-0.5 text-xs font-bold text-white shadow-crimsonGlow">
              #{a.rank} fix first
            </div>
          </Html>
        )}
      </group>

      {qt > 0.12 &&
        debris.map((p, i) => (
          <mesh
            key={i}
            position={[p.x, p.y, p.z]}
            rotation={[0, p.ry, p.rz]}
            scale={[p.sx * qt, p.sy, p.sz * qt]}
          >
            <boxGeometry />
            <meshStandardMaterial
              color={i % 3 === 0 ? "#5c382e" : "#8a7a64"}
              {...(viewMode === "xray" ? { transparent: true, opacity: 0.2 } : {})}
            />
          </mesh>
        ))}
    </>
  );
}

function LidarOverlay({ houses, t, active }: { houses: House[]; t: number; active: boolean }) {
  const geo = useMemo(() => {
    const chunks = houses.map((h) => lidarPoints(h, 1));
    const n = chunks.reduce((s, c) => s + c.length / 4, 0);
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const lo = new THREE.Color("#22D3EE");
    const mid = new THREE.Color("#F59E0B");
    const hi = new THREE.Color("#EF4444");
    let k = 0;

    chunks.forEach((c) => {
      for (let i = 0; i < c.length; i += 4, k++) {
        pos.set([c[i], c[i + 1] + 0.5, c[i + 2]], k * 3);
        const v = c[i + 3];
        const color = v < 0.4 ? lo.clone().lerp(mid, v / 0.4) : mid.clone().lerp(hi, (v - 0.4) / 0.6);
        col.set([color.r, color.g, color.b], k * 3);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [houses]);

  if (!active) return null;
  return (
    <points geometry={geo}>
      <pointsMaterial
        size={0.28}
        vertexColors
        transparent
        opacity={Math.min(1, 0.25 + t)}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function ScanSweep({ size, active }: { size: number; active: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.z = Math.sin(clock.elapsedTime * 0.6) * size;
  });
  if (!active) return null;
  return (
    <mesh ref={ref} position-y={4}>
      <planeGeometry args={[size * 2.4, 8]} />
      <meshBasicMaterial color="#06B6D4" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

function Water({ nbhd, level, t }: { nbhd: Neighborhood; level: number; t: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const kind = nbhd.layer.kind;

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const wob = kind === "flood" ? Math.sin(clock.elapsedTime * 1.6) * 0.07 : 0;
    // Surge peaks slightly during mid-storm drag, then settles to residual flood level
    const surgeWave = kind === "flood" ? Math.sin(t * Math.PI) * 0.35 : 0;
    ref.current.position.y = 0.04 + level * t + surgeWave + wob;
  });

  if (kind === "none" || (kind === "flood" && level * t < 0.02)) return null;
  const sz = nbhd.size * 2.4;
  return (
    <mesh ref={ref} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[sz, sz]} />
      <meshStandardMaterial
        color={nbhd.layer.color}
        transparent
        opacity={nbhd.layer.opacity * Math.min(1, t * 1.4)}
        roughness={kind === "flood" ? 0.15 : 1}
        metalness={kind === "flood" ? 0.3 : 0}
        depthWrite={false}
      />
    </mesh>
  );
}

function CameraRig({ nbhd, focus }: { nbhd: Neighborhood; focus: House | null }) {
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const camera = useThree((s) => s.camera);
  const goal = useRef<{ pos: THREE.Vector3; tgt: THREE.Vector3; frames: number } | null>(null);

  useEffect(() => {
    goal.current = focus
      ? {
          pos: new THREE.Vector3(focus.x + 15, 11, focus.z + 19),
          tgt: new THREE.Vector3(focus.x, focus.wallH / 2 + 0.5, focus.z),
          frames: 110,
        }
      : {
          pos: new THREE.Vector3(nbhd.size * 0.85, nbhd.size * 0.75, nbhd.size * 1.05),
          tgt: new THREE.Vector3(0, 0, 0),
          frames: 110,
        };
  }, [focus, nbhd]);

  useFrame(() => {
    const g = goal.current;
    if (!g || !controls) return;
    camera.position.lerp(g.pos, 0.07);
    controls.target.lerp(g.tgt, 0.07);
    controls.update();
    if (--g.frames <= 0) goal.current = null;
  });
  return null;
}

export default function NeighborhoodScene3D({
  nbhd,
  houses,
  analysis,
  viewMode,
  t,
  waterLevel,
  selectedId,
  onSelect,
  topIds,
}: SceneProps) {
  const focus = houses.find((h) => h.id === selectedId) ?? null;
  const ash = nbhd.layer.kind === "ash";
  const ground = useMemo(
    () =>
      new THREE.Color(nbhd.hazard === "wildfire" ? "#3b4a2f" : "#2f5d3a").lerp(
        new THREE.Color(ash ? "#27272a" : "#44403c"),
        ash ? t * 0.8 : t * 0.35
      ),
    [nbhd, t, ash]
  );
  const sz = nbhd.size * 2.4;

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [nbhd.size * 0.85, nbhd.size * 0.75, nbhd.size * 1.05], fov: 42, far: 600 }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={[viewMode === "xray" ? "#040812" : "#0a1020"]} />
      <fog attach="fog" args={["#0a1020", nbhd.size * 1.8, nbhd.size * 4.5]} />
      <hemisphereLight args={["#bcd4ff", "#1a1f2b", viewMode === "xray" ? 0.35 : 0.75]} />
      <directionalLight
        position={[nbhd.size, nbhd.size * 1.2, nbhd.size * 0.6]}
        intensity={viewMode === "xray" ? 0.6 : 1.5}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-nbhd.size}
        shadow-camera-right={nbhd.size}
        shadow-camera-top={nbhd.size}
        shadow-camera-bottom={-nbhd.size}
        shadow-camera-far={nbhd.size * 4}
      />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[sz, sz]} />
        <meshStandardMaterial color={ground} roughness={1} />
      </mesh>
      {nbhd.roads.map((r, i) => (
        <mesh key={i} rotation-x={-Math.PI / 2} position={[r.x, 0.03, r.z]} receiveShadow>
          <planeGeometry args={[r.w, r.d]} />
          <meshStandardMaterial color="#3f4651" roughness={0.95} />
        </mesh>
      ))}
      {nbhd.trees.map((tr, i) => {
        const burnt = nbhd.hazard === "wildfire" && t > 0.5;
        const down = (nbhd.hazard === "tornado" || nbhd.hazard === "hurricane") && t > 0.65 && i % 4 === 0;
        const windSway = Math.sin(t * Math.PI) * 0.18 * (i % 2 === 0 ? 1 : -1);
        return (
          <group key={i} position={[tr.x, 0, tr.z]} rotation-z={down ? 1.25 : windSway}>
            <mesh position={[0, tr.h * 0.25, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.28, tr.h * 0.5, 6]} />
              <meshStandardMaterial color="#4a3426" />
            </mesh>
            <mesh position={[0, tr.h * 0.7, 0]} castShadow>
              <coneGeometry args={[tr.r, tr.h * 0.7, 7]} />
              <meshStandardMaterial color={burnt ? "#1c1917" : "#1f5a35"} flatShading />
            </mesh>
          </group>
        );
      })}
      {houses.map((h) => (
        <House3D
          key={h.id}
          h={h}
          a={analysis.get(h.id)}
          viewMode={viewMode}
          t={t}
          selected={h.id === selectedId}
          isTop={topIds.includes(h.id)}
          onSelect={() => onSelect(h.id)}
        />
      ))}
      <Water nbhd={nbhd} level={waterLevel} t={t} />
      <StormEffects size={nbhd.size} t={t} active={viewMode !== "xray"} />
      <LidarOverlay houses={houses} t={t} active={viewMode === "xray"} />
      <ScanSweep size={nbhd.size} active={viewMode === "xray"} />
      <OrbitControls makeDefault enableDamping maxPolarAngle={1.5} minDistance={8} maxDistance={nbhd.size * 3} />
      <CameraRig nbhd={nbhd} focus={focus} />
    </Canvas>
  );
}
