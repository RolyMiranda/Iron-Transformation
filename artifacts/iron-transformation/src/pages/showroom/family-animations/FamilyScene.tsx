import { useLayoutEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { tokens } from "@workspace/iron-transformation-design-system/tokens";
import type { AnimationPart, FamilyAnimation } from "@workspace/showroom-animations";
import { buildModel, explodeOffset, type Element } from "./geometry";

export type Orbit = { az: number; el: number; dist: number };
export type ViewState = {
  config: FamilyAnimation;
  explode: number;
  openDeg: number;
  lightOn: boolean;
  orbit: Orbit;
  selected: AnimationPart | null;
  isolate: boolean;
  onPick: (id: AnimationPart) => void;
};

const C = tokens.color.light;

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

export function FamilyScene({ config, explode, openDeg, lightOn, orbit, selected, isolate, onPick }: ViewState) {
  const model = useMemo(() => buildModel(config), [config]);
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => { invalidate(); }, [invalidate, explode, openDeg, lightOn, selected, isolate, model]);
  const base = Math.max(model.W, model.H) * 2.2;
  const ang = config.family === "door" ? (Math.min(openDeg, config.parameters.maxOpenDegrees) * Math.PI) / 180 : 0;

  const mat = (el: Element) => {
    const active = selected === el.part;
    const dim = isolate && selected && !active;
    if (el.kind === "glass") {
      const lit = config.family === "lighting" && lightOn;
      return <meshStandardMaterial color={active || lit ? C.primary : C.muted} emissive={lit ? C.primary : C.background} emissiveIntensity={lit ? 0.9 : 0} transparent opacity={dim ? 0.08 : 0.45} />;
    }
    return <meshStandardMaterial color={active ? C.primary : C.foreground} metalness={0.6} roughness={0.42} transparent={!!dim} opacity={dim ? 0.12 : 1} />;
  };
  const mesh = (el: Element, i: number, dx = 0) => {
    const off = explodeOffset(config, el.part, explode);
    const pos: [number, number, number] = [el.c[0] - dx + off[0], el.c[1] + off[1], el.c[2] + off[2]];
    return (
      <mesh key={i} position={pos} rotation={[0, 0, el.rz ?? 0]}
        onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(el.part); }}>
        {el.kind === "round"
          ? <cylinderGeometry args={[el.s[0] / 2, el.s[0] / 2, el.s[1], 20]} />
          : <boxGeometry args={el.s} />}
        {mat(el)}
      </mesh>
    );
  };
  const fixed = model.els.map((el, i) => ({ el, i })).filter(({ el }) => el.leaf === undefined);

  return (
    <>
      <color attach="background" args={[C.background]} />
      <ambientLight intensity={config.family === "lighting" && lightOn ? 0.55 : 0.75} />
      <directionalLight position={[3, 4, 5]} intensity={1.5} />
      <directionalLight position={[-4, 2, -3]} intensity={0.5} />
      <Rig orbit={orbit} base={base} />
      {fixed.map(({ el, i }) => mesh(el, i))}
      {model.leaves.map((leaf, L) => (
        <group key={L} position={[leaf.pivotX, 0, 0]} rotation={[0, -leaf.dir * ang, 0]}>
          {model.els.map((el, i) => (el.leaf === L ? (
            el.kind === "round" && el.part === "detail"
              ? meshRing(el, i, leaf.pivotX)
              : mesh(el, i, leaf.pivotX)
          ) : null))}
        </group>
      ))}
      {config.family === "lighting" && lightOn && model.beams.map((b, i) => (
        <mesh key={`b${i}`} position={[0, b.y + (b.dir * b.length) / 2, 0.05]} rotation={[0, 0, b.dir === 1 ? 0 : Math.PI]}>
          <coneGeometry args={[b.width, b.length, 24, 1, true]} />
          <meshBasicMaterial color={C.primary} transparent opacity={0.16} depthWrite={false} />
        </mesh>
      ))}
    </>
  );

  function meshRing(el: Element, i: number, dx: number) {
    const off = explodeOffset(config, el.part, explode);
    const active = selected === el.part, dim = isolate && selected && !active;
    return (
      <mesh position={[el.c[0] - dx + off[0], el.c[1] + off[1], el.c[2] + off[2]]} onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onPick(el.part); }} key={i}>
        <torusGeometry args={[el.s[0] / 2, el.s[2] / 2, 8, 28]} />
        <meshStandardMaterial color={active ? C.primary : C.foreground} metalness={0.6} roughness={0.42} transparent={!!dim} opacity={dim ? 0.12 : 1} />
      </mesh>
    );
  }
}
