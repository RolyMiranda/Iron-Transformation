import type { KeyboardEvent, MouseEvent } from "react";
import { tokens } from "@workspace/iron-transformation-design-system/tokens";
import type { PilotConfig, PilotStep } from "../model";

type Part = PilotStep["id"];
type Props = {
  pilot: PilotConfig;
  explode: number;
  openDeg: number;
  selected: Part | null;
  isolate: boolean;
  onPick: (part: Part | null) => void;
};
const C = tokens.color.light;
const labels: Record<Part, string> = { frame: "Frame", pickets: "Pickets", rings: "Ornament", hardware: "Hinges" };
const offsets: Record<Part, number> = { frame: 0.3, pickets: 0.8, rings: 1.2, hardware: 1.6 };

/** Functional, accessible vector fallback. No WebGL, physical dimensions or hidden geometry required. */
export function GateSchematic({ pilot, explode, openDeg, selected, isolate, onPick }: Props) {
  const W = pilot.widthRatio, H = pilot.heightRatio, L = W / 2;
  const top = (x: number) => H * 0.08 * (1 + Math.cos(Math.PI * x / L));
  const spread = (id: Part) => (explode / 100) * pilot.explodeDistance * (pilot.partOffsets?.[id] ?? offsets[id]);
  const color = (id: Part) => selected === id ? C.primary : C.foreground;
  const activation = (id: Part) => ({
    role: "button" as const, tabIndex: 0, "aria-label": `Inspect ${pilot.partLabels?.[id] || labels[id]}`,
    onClick: (event: MouseEvent<SVGGElement>) => { event.stopPropagation(); onPick(id); },
    onKeyDown: (event: KeyboardEvent<SVGGElement>) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onPick(id); }
    },
    opacity: isolate && selected && selected !== id ? 0.15 : 1,
    className: "cursor-pointer focus-visible:outline-none focus-visible:stroke-primary",
  });
  const rail = (offset: number) => Array.from({ length: 25 }, (_, i) => {
    const x = i * L / 24;
    return `${i === 0 ? "M" : "L"} ${x} ${top(x) + offset}`;
  }).join(" ");
  const leaves = [1, -1].map((side) => {
    const count = side === 1 ? Math.ceil(pilot.picketCount / 2) : Math.floor(pilot.picketCount / 2);
    const spacing = (L - 0.12) / (count + 1);
    const xs = Array.from({ length: count }, (_, i) => 0.06 + spacing * (i + 1));
    const scale = Math.max(0.05, Math.cos(openDeg * Math.PI / 180)) * side;
    return (
      <g key={side} transform={`translate(${side === 1 ? 0 : W},0) scale(${scale},1)`}>
        <g {...activation("frame")} transform={`translate(${-spread("frame") * 0.12},${spread("frame") * 0.1})`}
          fill="none" stroke={color("frame")} strokeWidth={0.045}>
          <path d={`${rail(0)} M 0 ${top(0)} V ${H} H ${L} V 0 ${rail(H * 0.14)} M 0 ${H * 0.75} H ${L}`} />
          <title>{pilot.partLabels?.frame || labels.frame}</title>
        </g>
        <g {...activation("pickets")} transform={`translate(${spread("pickets") * 0.22},${-spread("pickets") * 0.13})`}
          fill={color("pickets")} stroke={color("pickets")} strokeWidth={0.018}>
          {xs.map((x) => <g key={x}>
            <path d={`M ${x} ${H} V ${top(x) - 0.08}`} />
            <path d={`M ${x} ${top(x) - 0.16} l -0.035 0.1 h 0.07 Z`} />
          </g>)}
          <title>{pilot.partLabels?.pickets || labels.pickets}</title>
        </g>
        <g {...activation("rings")} transform={`translate(${spread("rings") * 0.1},${-spread("rings") * 0.35})`}
          stroke={color("rings")} strokeWidth={0.018} fill="none">
          {xs.slice(0, -1).map((x) => <circle key={x} cx={x + spacing / 2} cy={top(x + spacing / 2) + H * 0.07} r={Math.min(spacing * 0.4, H * 0.052)} />)}
          <title>{pilot.partLabels?.rings || labels.rings}</title>
        </g>
        <g {...activation("hardware")} transform={`translate(${-spread("hardware") * 0.25},0)`}
          fill={color("hardware")}>
          {[H * 0.25, H * 0.8].map((y) => <rect key={y} x={-0.05} y={y} width={0.08} height={0.12} rx={0.015} />)}
          <title>{pilot.partLabels?.hardware || labels.hardware}</title>
        </g>
      </g>
    );
  });
  return (
    <div className="flex h-full flex-col">
      <svg className="min-h-0 w-full flex-1" viewBox={`-0.6 -0.6 ${W + 1.2} ${H + 1.2}`}
        aria-label="Interactive two-dimensional assembly concept, not a fabrication drawing"
        data-testid="svg-gate-fallback" onClick={() => onPick(null)}>
        {leaves}
      </svg>
      <p className="px-3 pb-3 text-center text-xs text-muted-foreground">2D assembly view on this device. Original photographs are in Overview.</p>
    </div>
  );
}
