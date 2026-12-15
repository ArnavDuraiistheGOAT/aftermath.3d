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

  const isTransparent = opacity < 1;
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
        {[-h.w * 0.4, 0, h.w * 0.4].map((px, i) =>
          [-h.d * 0.4, h.d * 0.4].map((pz, j) => (
            <mesh key={`${i}-${j}`} position={[px, pierH / 2, pz]} castShadow receiveShadow>
              <boxGeometry args={[0.48, pierH, 0.48]} />
              <meshStandardMaterial
                map={tex.brickMap}
                bumpMap={tex.brickBump}
                bumpScale={0.05}
                roughness={0.92}
                transparent={isTransparent}
                opacity={opacity}
                depthWrite={!isTransparent}
              />
            </mesh>
          ))
        )}

        <group position={[shiftX, pierH - severity * impactProgress * 0.12, 0]} rotation={[0, 0, tiltZ]}>
          <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
            <boxGeometry args={[h.w + 0.24, 0.18, h.d + 0.24]} />
            <meshStandardMaterial
              color="#5c4d3c"
              roughness={0.9}
              transparent={isTransparent}
              opacity={opacity}
              depthWrite={!isTransparent}
            />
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
              transparent={isTransparent}
              opacity={opacity}
              depthWrite={!isTransparent}
            />
          </mesh>

          {[-h.w / 2, h.w / 2].map((cx, idx) => (
            <mesh key={idx} position={[cx, wallH / 2 + 0.15, porchDepth / 2]}>
              <boxGeometry args={[0.14, wallH + 0.04, bodyDepth + 0.06]} />
              <meshStandardMaterial
                color="#f5f0e6"
                roughness={0.75}
                transparent={isTransparent}
                opacity={opacity}
                depthWrite={!isTransparent}
              />
            </mesh>
          ))}

          {porchDepth > 0 && (
            <>
              {[-h.w * 0.42, h.w * 0.42].map((cx, idx) => (
                <mesh key={idx} position={[cx, wallH / 2 + 0.12, frontZ + 0.18]} castShadow>
                  <cylinderGeometry args={[0.1, 0.12, wallH, 10]} />
                  <meshStandardMaterial
                    color="#f5f0e6"
                    roughness={0.75}
                    transparent={isTransparent}
                    opacity={opacity}
                    depthWrite={!isTransparent}
                  />
                </mesh>
              ))}
              <mesh position={[0, 0.68, frontZ + 0.18]}>
                <boxGeometry args={[h.w * 0.84, 0.07, 0.08]} />
                <meshStandardMaterial
                  color="#f5f0e6"
                  transparent={isTransparent}
                  opacity={opacity}
                  depthWrite={!isTransparent}
                />
              </mesh>
            </>
          )}

          {h.stories > 0 && (
            <>
              <mesh position={[0, 1.15, frontZ + porchDepth - 0.03]}>
                <boxGeometry args={[0.98, 2.08, 0.08]} />
                <meshStandardMaterial
                  color="#4a2518"
                  roughness={0.7}
                  transparent={isTransparent}
                  opacity={opacity}
                  depthWrite={!isTransparent}
                />
              </mesh>
              {[-h.w * 0.28, h.w * 0.28].map((wx, idx) => (
                <group key={idx} position={[wx, 1.5, frontZ + porchDepth - 0.03]}>
                  <mesh>
                    <boxGeometry args={[1.08, 1.35, 0.08]} />
                    <meshStandardMaterial
                      map={tex.windowMap}
                      color={qt > 0.45 ? "#334155" : "#ffffff"}
                      emissive={viewMode === "mesh" && qt <= 0.45 ? "#1d4ed8" : "#000000"}
                      emissiveIntensity={0.18}
                      roughness={0.2}
                      transparent={isTransparent}
                      opacity={opacity}
                      depthWrite={!isTransparent}
                    />
                  </mesh>
                  {[-0.68, 0.68].map((sx, sIdx) => (
                    <mesh key={sIdx} position={[sx, 0, -0.01]}>
                      <boxGeometry args={[0.24, 1.35, 0.05]} />
                      <meshStandardMaterial
                        color="#1e3a2f"
                        transparent={isTransparent}
                        opacity={opacity}
                        depthWrite={!isTransparent}
                      />
                    </mesh>
                  ))}
                </group>
              ))}
            </>
          )}

          <mesh position={[-h.w * 0.26, wallH + h.roofRise * 0.55, 0.5]} castShadow>
            <boxGeometry args={[0.7, 1.8, 0.7]} />
            <meshStandardMaterial
              map={tex.brickMap}
              bumpMap={tex.brickBump}
              bumpScale={0.05}
              roughness={0.92}
              transparent={isTransparent}
              opacity={opacity}
              depthWrite={!isTransparent}
            />
          </mesh>

          <mesh geometry={roof} position={[0, wallH + 0.15, 0]} castShadow receiveShadow>
            <meshStandardMaterial
              map={tex.shingleMap}
              bumpMap={tex.shingleBump}
              bumpScale={0.07}
              color={roofColor}
              emissive={emissive}
              side={THREE.DoubleSide}
              roughness={0.85}
              transparent={isTransparent}
              opacity={opacity}
              depthWrite={!isTransparent}
            />
          </mesh>

          {isBurning && (
            <group ref={flameRef} position={[0, wallH + 0.45, 0]}>
              {[
                [-1.1, 0, -0.7],
                [0.9, 0.25, 0.5],
                [0, 0.45, -0.2],
              ].map(([fx, fy, fz], idx) => (
                <mesh key={idx} position={[fx, fy, fz]}>
                  <coneGeometry args={[1.15, 2.8, 7]} />
                  <meshBasicMaterial color={idx === 1 ? "#facc15" : "#f97316"} transparent opacity={0.88} />
                </mesh>
              ))}
            </group>
          )}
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
              color={hazard === "wildfire" ? "#292524" : i % 3 === 0 ? "#5c382e" : "#8a7a64"}
              transparent={viewMode === "xray"}
              opacity={viewMode === "xray" ? 0.2 : 1}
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
    const wob = kind === "flood" ? Math.sin(clock.elapsedTime * 2.1) * 0.08 : 0;
    const surgeWave = kind === "flood" ? Math.sin(t * Math.PI) * 0.45 : 0;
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
  const isFire = nbhd.hazard === "wildfire";
  const isTornado = nbhd.hazard === "tornado";
  const isStorm = !isFire && !isTornado;

  const ground = useMemo(
    () =>
      new THREE.Color(isFire ? "#3b4a2f" : "#2d5a36").lerp(
        new THREE.Color(ash ? "#1c1917" : "#44403c"),
        ash ? t * 0.85 : t * 0.35
      ),
    [t, ash, isFire]
  );

  const skyColor =
    viewMode === "xray"
      ? "#040812"
      : isFire && t > 0.1
      ? new THREE.Color("#0a1020").lerp(new THREE.Color("#2b1208"), Math.min(1, t * 1.15)).getStyle()
      : isTornado && t > 0.08
      ? new THREE.Color("#0a1020").lerp(new THREE.Color("#141b24"), Math.sin(t * Math.PI)).getStyle()
      : "#0a1020";

  const sz = nbhd.size * 2.4;

  return (
    <Canvas
      shadows
      dpr={[1, 1.75]}
      camera={{ position: [nbhd.size * 0.85, nbhd.size * 0.75, nbhd.size * 1.05], fov: 42, far: 600 }}
      onPointerMissed={() => onSelect(null)}
    >
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[skyColor, nbhd.size * 1.8, nbhd.size * 4.5]} />
      <hemisphereLight
        args={[isFire && t > 0.2 ? "#fdba74" : "#bcd4ff", "#1a1f2b", viewMode === "xray" ? 0.35 : 0.85]}
      />
      <directionalLight
        position={[nbhd.size, nbhd.size * 1.2, nbhd.size * 0.6]}
        color={isFire && t > 0.2 ? "#fed7aa" : "#ffffff"}
        intensity={viewMode === "xray" ? 0.6 : 1.7}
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
        <group key={i} position={[r.x, 0.03, r.z]}>
          <mesh rotation-x={-Math.PI / 2} receiveShadow>
            <planeGeometry args={[r.w, r.d]} />
            <meshStandardMaterial color="#333942" roughness={0.94} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
            <planeGeometry args={[r.w > r.d ? r.w * 0.92 : 0.22, r.d >= r.w ? r.d * 0.92 : 0.22]} />
            <meshBasicMaterial color="#eab308" transparent opacity={0.45} />
          </mesh>
        </group>
      ))}

      {nbhd.trees.map((tr, i) => {
        const burnt = isFire && t > 0.45;
        const [tx, tz] = isTornado ? tornadoPath(nbhd.size, t) : [9999, 9999];
        const nearTornado = isTornado && Math.hypot(tr.x - tx, tr.z - tz) < 15;
        const down =
          (isTornado && (nearTornado || (t > 0.6 && i % 3 === 0))) ||
          (isStorm && t > 0.7 && i % 5 === 0);
        const windSway = !isFire ? Math.sin(t * Math.PI) * 0.24 * (i % 2 === 0 ? 1 : -1) : 0;
        const leafColor = burnt ? "#1c1917" : i % 2 === 0 ? "#1f5a35" : "#276b3f";
        return (
          <group key={i} position={[tr.x, 0, tr.z]} rotation-z={down ? 1.28 : windSway}>
            <mesh position={[0, tr.h * 0.25, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.3, tr.h * 0.5, 8]} />
              <meshStandardMaterial color="#4a3426" roughness={0.95} />
            </mesh>
            <mesh position={[0, tr.h * 0.65, 0]} castShadow>
              <coneGeometry args={[tr.r, tr.h * 0.55, 9]} />
              <meshStandardMaterial color={leafColor} roughness={0.85} />
            </mesh>
            <mesh position={[0, tr.h * 0.92, 0]} castShadow>
              <coneGeometry args={[tr.r * 0.72, tr.h * 0.45, 9]} />
              <meshStandardMaterial color={leafColor} roughness={0.85} />
            </mesh>
          </group>
        );
      })}

      {houses.map((h) => (
        <House3D
          key={h.id}
          h={h}
          a={analysis.get(h.id)}
          hazard={nbhd.hazard}
          nbhdSize={nbhd.size}
          viewMode={viewMode}
          t={t}
          selected={h.id === selectedId}
          isTop={topIds.includes(h.id)}
          onSelect={() => onSelect(h.id)}
        />
      ))}

      <Water nbhd={nbhd} level={waterLevel} t={t} />
      <TornadoSystem size={nbhd.size} t={t} active={isTornado && viewMode !== "xray"} />
      <WildfireSystem size={nbhd.size} t={t} active={isFire && viewMode !== "xray"} />
      <HurricaneRainSystem size={nbhd.size} t={t} active={isStorm && viewMode !== "xray"} />

      <LidarOverlay houses={houses} t={t} active={viewMode === "xray"} />
      <ScanSweep size={nbhd.size} active={viewMode === "xray"} />
      <OrbitControls makeDefault enableDamping maxPolarAngle={1.5} minDistance={8} maxDistance={nbhd.size * 3} />
      <CameraRig nbhd={nbhd} focus={focus} />
    </Canvas>
  );
}
