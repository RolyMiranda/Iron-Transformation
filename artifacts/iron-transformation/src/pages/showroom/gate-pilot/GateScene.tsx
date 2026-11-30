import { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { tokens } from "@workspace/iron-transformation-design-system/tokens";
import type { PilotConfig, PilotStep } from "../model";

export type PartId = PilotStep["id"];
export type CameraView = PilotStep["cameraViewId"];
export type Orbit = { az: number; el: number; dist: number };

export const VIEWS: Record<CameraView, Orbit> = {
  front: { az: 0, el: 0.12, dist: 1 },
  side: { az: 0.95, el: 0.22, dist: 1 },
  hinge: { az: -0.75, el: 0.1, dist: 0.7 },
};
export const ORBIT_LIMITS = { az: 1.3, elMin: -0.15, elMax: 0.9, distMin: 0.55, distMax: 1.6 };

const C = tokens.color.light;
// Visual-only explode offsets (leaf-local units), interpolated from the assembled pose.
const EXPLODE: Record<PartId, [number, number, number]> = {
  frame: [0, 0, -1],
  pickets: [0, 0, 1],
  rings: [0, 0.15, 1],
  hardware: [0, 0, -1],
};
const DEFAULT_OFFSETS: Record<PartId, number> = { frame: 0.3, pickets: 0.8, rings: 1.2, hardware: 1.6 };

type Props = {
  pilot: PilotConfig;
  explode: number; // 0..100
  openDeg: number;
  orbit: Orbit;
  selected: PartId | null;
  isolate: boolean;
  onPick: (id: PartId) => void;
};

function Rig({ orbit, base }: { orbit: Orbit; base: number }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    const d = base * orbit.dist;
    camera.position.set(Math.sin(orbit.az) * Math.cos(orbit.el) * d, Math.sin(orbit.el) * d, Math.cos(orbit.az) * Math.cos(orbit.el) * d);
    camera.lookAt(0, 0, 0);
    invalidate();
  }, [camera, invalidate, orbit, base]);
  return null;
}

type Box = { p: [number, number, number]; s: [number, number, number]; r?: number };

function leafParts(L: number, H: number, n: number) {
  const t = 0.05;
  const top = (x: number) => H / 2 - H * 0.08 * (1 + Math.cos(Math.PI * x / L));
  const frame: Box[] = [
    { p: [t / 2, (top(0) - H / 2) / 2, 0], s: [t, top(0) + H / 2, t] },
    { p: [L - t / 2, 0, 0], s: [t, H, t] },
    { p: [L / 2, -H / 2 + t / 2, 0], s: [L, t, t] },
    { p: [L / 2, -H * 0.25, 0], s: [L, t * 0.7, t * 0.7] },
  ];
  // Visible arched silhouette only; this curve is not a measured fabrication contour.
  for (const offset of [0, -H * 0.14]) {
    for (let i = 0; i < 20; i++) {
      const x = L * i / 20, nextX = L * (i + 1) / 20;
      const y = top(x) + offset, nextY = top(nextX) + offset;
      frame.push({ p: [(x + nextX) / 2, (y + nextY) / 2, 0], s: [Math.hypot(nextX - x, nextY - y) + 0.002, t, t], r: Math.atan2(nextY - y, nextX - x) });
    }
  }
  const step = (L - 2 * t) / (n + 1);
  const pickets = Array.from({ length: n }, (_, i) => {
    const x = t + step * (i + 1);
    return { x, top: top(x) };
  });
  const ringR = Math.min(step * 0.42, H * 0.052);
  const rings = pickets.slice(0, -1).map(({ x }) => ({ x: x + step / 2, y: top(x + step / 2) - H * 0.07 }));
  return { frame, pickets, rings, ringR, t };
}

export function GateScene({ pilot, explode, openDeg, orbit, selected, isolate, onPick }: Props) {
  const W = pilot.widthRatio;
  const H = pilot.heightRatio;
  const L = W / 2;
  const leftCount = Math.ceil(pilot.picketCount / 2);
  const rightCount = Math.floor(pilot.picketCount / 2);
  const left = useMemo(() => leafParts(L, H, leftCount), [L, H, leftCount]);
  const right = useMemo(() => leafParts(L, H, rightCount), [L, H, rightCount]);
  const k = (explode / 100) * pilot.explodeDistance;
  const ang = (Math.min(openDeg, pilot.maxOpenDegrees) * Math.PI) / 180;
  const base = Math.max(W, H) * 1.35;

  const mat = (id: PartId) => {
    const active = selected === id;
    const dim = isolate && selected && !active;
    return <meshStandardMaterial color={active ? C.primary : C.foreground} metalness={0.6} roughness={0.42} transparent={!!dim} opacity={dim ? 0.12 : 1} />;
  };
  const pick = (id: PartId) => (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(id); };
  const off = (id: PartId): [number, number, number] =>
    EXPLODE[id].map((v) => v * k * (pilot.partOffsets?.[id] ?? DEFAULT_OFFSETS[id])) as [number, number, number];

  const leaf = (side: 1 | -1) => {
    const g = side === 1 ? left : right;
    return (
    <group key={side} position={[-side * (L + 0.04), 0, 0]} rotation={[0, -side * ang, 0]} scale={[side, 1, 1]}>
      <group position={off("frame")} onClick={pick("frame")}>
        {g.frame.map((b, i) => <mesh key={i} position={b.p} rotation={[0, 0, b.r || 0]}><boxGeometry args={b.s} />{mat("frame")}</mesh>)}
      </group>
      <group position={off("pickets")} onClick={pick("pickets")}>
        {g.pickets.map(({ x, top }) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh position={[0, (top - H / 2) / 2, 0]}><cylinderGeometry args={[0.014, 0.014, top + H / 2, 8]} />{mat("pickets")}</mesh>
            <mesh position={[0, top + 0.07, 0]}><coneGeometry args={[0.035, 0.14, 4]} />{mat("pickets")}</mesh>
          </group>
        ))}
      </group>
      <group position={off("rings")} onClick={pick("rings")}>
        {g.rings.map(({ x, y }) => <mesh key={x} position={[x, y, 0]}><torusGeometry args={[g.ringR, 0.011, 8, 28]} />{mat("rings")}</mesh>)}
      </group>
      <group position={off("hardware")} onClick={pick("hardware")}>
        {[H * 0.38, -H * 0.38].map((y) => <mesh key={y} position={[-0.02, y, 0]}><cylinderGeometry args={[0.03, 0.03, 0.16, 12]} />{mat("hardware")}</mesh>)}
        {side === 1 && <mesh position={[L - 0.02, 0, 0.04]}><boxGeometry args={[0.05, 0.14, 0.04]} />{mat("hardware")}</mesh>}
      </group>
    </group>
  ); };

  return (
    <>
      <color attach="background" args={[C.background]} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[3, 4, 5]} intensity={1.6} />
      <directionalLight position={[-4, 2, -3]} intensity={0.5} />
      <Rig orbit={orbit} base={base} />
      <group position={[0, -0.05, 0]}>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (L + 0.1), 0.05, 0]} onClick={pick("frame")}>
            <boxGeometry args={[0.1, H + 0.3, 0.1]} />{mat("frame")}
          </mesh>
        ))}
        {leaf(1)}
        {leaf(-1)}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -H / 2 - 0.1, 0]}>
          <planeGeometry args={[W * 3, W * 3]} />
          <meshStandardMaterial color={C.border} />
        </mesh>
      </group>
    </>
  );
}
