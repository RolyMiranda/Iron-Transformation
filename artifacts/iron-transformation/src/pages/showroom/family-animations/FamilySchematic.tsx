import { useMemo } from "react";
import { buildModel, explodeOffset, type Element } from "./geometry";
import type { ViewState } from "./FamilyScene";
import { tokens } from "@workspace/iron-transformation-design-system/tokens";

type P3 = [number, number, number];
const C = tokens.color.light;

/** WebGL-free projection of the same declarative model, driven by the same controls. */
export function FamilySchematic({ config, explode, openDeg, lightOn, orbit, selected, isolate, onPick }: ViewState) {
  const model = useMemo(() => buildModel(config), [config]);
  const ang = config.family === "door" ? (Math.min(openDeg, config.parameters.maxOpenDegrees) * Math.PI) / 180 : 0;
  const ca = Math.cos(orbit.az), sa = Math.sin(orbit.az), ce = Math.cos(orbit.el), se = Math.sin(orbit.el);
  const project = ([x, y, z]: P3) => {
    const xr = x * ca - z * sa, zr = x * sa + z * ca;
    return { x: xr, y: -(y * ce - zr * se), depth: zr * ce + y * se };
  };

  const polys = model.els.map((el, i) => {
    const off = explodeOffset(config, el.part, explode);
    const leaf = el.leaf !== undefined ? model.leaves[el.leaf] : undefined;
    const [w, h] = el.s, r = el.rz ?? 0;
    const local: [number, number][] = el.kind === "round" && el.part === "detail"
      ? Array.from({ length: 16 }, (_, k) => [Math.cos((k / 16) * Math.PI * 2) * (w / 2), Math.sin((k / 16) * Math.PI * 2) * (w / 2)])
      : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
    const pts = local.map(([lx, ly]) => {
      let x = el.c[0] + lx * Math.cos(r) - ly * Math.sin(r) + off[0];
      const y = el.c[1] + lx * Math.sin(r) + ly * Math.cos(r) + off[1];
      let z = el.c[2] + el.s[2] / 2 + off[2];
      if (leaf) {
        const dx = x - leaf.pivotX;
        x = leaf.pivotX + dx * Math.cos(ang);
        z = z + dx * Math.sin(ang) * leaf.dir;
      }
      return project([x, y, z]);
    });
    const depth = pts.reduce((a, p) => a + p.depth, 0) / pts.length;
    return { el, i, pts, depth };
  }).sort((a, b) => a.depth - b.depth);

  const size = Math.max(model.W, model.H) * 1.5 * orbit.dist;
  const fill = (el: Element) => {
    if (el.kind === "glass") return selected === el.part || (config.family === "lighting" && lightOn) ? C.primary : C.muted;
    return selected === el.part ? C.primary : C.foreground;
  };
  const opacity = (el: Element) => {
    const dim = isolate && selected && selected !== el.part;
    if (dim) return 0.1;
    return el.kind === "glass" ? 0.5 : el.kind === "round" && el.part === "detail" ? 0 : 1;
  };

  return (
    <svg viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} className="h-full w-full bg-background" role="img"
      aria-label={`Illustrative ${config.family} concept drawing, ${Math.round(explode)}% exploded`} data-testid="svg-family-fallback">
      {config.family === "lighting" && lightOn && model.beams.map((b, i) => {
        const a = project([-b.width * 0.4, b.y, 0]), c = project([b.width * 0.4, b.y, 0]);
        const d = project([b.width * 1.4, b.y + b.dir * b.length, 0]), e = project([-b.width * 1.4, b.y + b.dir * b.length, 0]);
        return <polygon key={`b${i}`} points={[a, c, d, e].map((p) => `${p.x},${p.y}`).join(" ")} fill={C.primary} opacity={0.18} />;
      })}
      {polys.map(({ el, i, pts }) => (
        <polygon key={i} points={pts.map((p) => `${p.x},${p.y}`).join(" ")}
          fill={fill(el)} fillOpacity={opacity(el)}
          stroke={el.kind === "round" && el.part === "detail" ? fill(el) : C.background}
          strokeOpacity={isolate && selected && selected !== el.part ? 0.1 : 1}
          strokeWidth={size * (el.kind === "round" && el.part === "detail" ? 0.006 : 0.0015)}
          className="cursor-pointer" onClick={() => onPick(el.part)} data-part={el.part} />
      ))}
    </svg>
  );
}
