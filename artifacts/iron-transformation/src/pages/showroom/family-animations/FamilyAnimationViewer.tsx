import { Component, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, KeyboardEvent, PointerEvent, WheelEvent } from "react";
import { Canvas } from "@react-three/fiber";
import { gsap } from "gsap";
import { ChevronLeft, ChevronRight, Focus, Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Slider } from "@workspace/iron-transformation-design-system/components/ui/slider";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";
import type { AnimationPart, FamilyAnimation } from "@workspace/showroom-animations";
import { FamilyScene, type Orbit } from "./FamilyScene";
import { FamilySchematic } from "./FamilySchematic";

type View = "front" | "side" | "detail";
const VIEWS: Record<View, Orbit> = { front: { az: 0, el: 0.12, dist: 1 }, side: { az: 0.95, el: 0.22, dist: 1 }, detail: { az: -0.55, el: 0.18, dist: 0.65 } };
const LIMITS = { az: 1.3, elMin: -0.15, elMax: 0.9, distMin: 0.5, distMax: 1.6 };
const FAMILY_NAME = { door: "Door", railing: "Stair railing", fence: "Fence", lighting: "Wall light" } as const;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

class GLBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}
function hasWebGL() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}
function paramSummary(config: FamilyAnimation): string {
  const p = config.parameters as Record<string, string | number>;
  return Object.entries(p).filter(([k]) => k !== "maxOpenDegrees").map(([k, v]) => `${k.replace(/([A-Z])/g, " $1").toLowerCase()}: ${v}`).join(" · ");
}

export default function FamilyAnimationViewer({ config }: { config: FamilyAnimation }) {
  const reduce = useMemo(() => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  const glOk = useMemo(() => typeof document !== "undefined" && hasWebGL(), []);
  const steps = config.steps;
  const [explode, setExplode] = useState(0);
  const [openDeg, setOpenDeg] = useState(0);
  const [lightOn, setLightOn] = useState(true);
  const [orbit, setOrbit] = useState<Orbit>(VIEWS.front);
  const [selected, setSelected] = useState<AnimationPart | null>(null);
  const [isolate, setIsolate] = useState(false);
  const [stepIndex, setStepIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const hoverTween = useRef<gsap.core.Tween | null>(null);
  const camTween = useRef<gsap.core.Tween | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const proxy = useRef({ explode: 0 });

  const stopPlay = () => { tl.current?.kill(); tl.current = null; hoverTween.current?.kill(); hoverTween.current = null; setPlaying(false); };
  useEffect(() => () => { tl.current?.kill(); hoverTween.current?.kill(); camTween.current?.kill(); }, []);
  const scrub = (v: number) => { stopPlay(); proxy.current.explode = v; setExplode(v); };
  const hoverExplode = (to: number) => {
    stopPlay();
    camTween.current?.kill();
    if (reduce) return;
    hoverTween.current = gsap.to(proxy.current, {
      explode: to, duration: 0.72, ease: "power2.inOut",
      onUpdate: () => setExplode(Math.round(proxy.current.explode * 10) / 10),
      onComplete: () => { hoverTween.current = null; },
    });
  };
  const togglePlay = () => {
    if (playing) { stopPlay(); return; }
    hoverTween.current?.kill(); hoverTween.current = null; camTween.current?.kill();
    if (reduce) { scrub(explode > 50 ? 0 : 100); return; }
    proxy.current.explode = explode;
    // Each cycle animates absolute targets 100 → 0 so repeated loops never drift.
    tl.current = gsap.timeline({ onUpdate: () => setExplode(Math.round(proxy.current.explode * 10) / 10), onComplete: () => { tl.current = null; setPlaying(false); } })
      .to(proxy.current, { explode: 100, duration: 1.8 * (1 - explode / 100) + 0.2, ease: "power2.inOut" })
      .to(proxy.current, { explode: 0, duration: 1.8, ease: "power2.inOut", delay: 0.8 });
    setPlaying(true);
  };
  const goView = (target: Orbit) => {
    stopPlay();
    camTween.current?.kill();
    if (reduce) { setOrbit(target); return; }
    const p = { ...orbit };
    camTween.current = gsap.to(p, { ...target, duration: 0.7, ease: "power2.out", onUpdate: () => setOrbit({ ...p }) });
  };
  const goStep = (i: number) => {
    const s = steps[i];
    if (!s) return;
    stopPlay();
    setStepIndex(i); setSelected(s.partId); goView(VIEWS[s.cameraViewId]);
  };
  const reset = () => {
    stopPlay(); camTween.current?.kill(); proxy.current.explode = 0;
    setExplode(0); setOpenDeg(0); setLightOn(true); setOrbit(VIEWS.front); setSelected(null); setIsolate(false); setStepIndex(-1);
  };
  const pick = (id: AnimationPart) => {
    stopPlay(); camTween.current?.kill();
    setSelected(id); setStepIndex(steps.findIndex((s) => s.partId === id));
  };
  const nudge = (daz: number, del: number, ddist = 0) => {
    stopPlay();
    camTween.current?.kill();
    setOrbit((o) => ({ az: clamp(o.az + daz, -LIMITS.az, LIMITS.az), el: clamp(o.el + del, LIMITS.elMin, LIMITS.elMax), dist: clamp(o.dist + ddist, LIMITS.distMin, LIMITS.distMax) }));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => { if (e.pointerType !== "touch" || e.isPrimary) drag.current = { x: e.clientX, y: e.clientY }; };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || e.buttons === 0) return;
    const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
    if (Math.abs(dx) + Math.abs(dy) < 3) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY };
    nudge(-dx * 0.008, dy * 0.006);
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => nudge(0, 0, e.deltaY > 0 ? 0.06 : -0.06);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const map: Record<string, [number, number, number]> = { ArrowLeft: [0.1, 0, 0], ArrowRight: [-0.1, 0, 0], ArrowUp: [0, 0.08, 0], ArrowDown: [0, -0.08, 0], "+": [0, 0, -0.08], "=": [0, 0, -0.08], "-": [0, 0, 0.08] };
    const m = map[e.key];
    if (m) { e.preventDefault(); nudge(...m); }
  };

  const state = { config, explode, openDeg, lightOn, orbit, selected, isolate, onPick: pick };
  const fallback = <FamilySchematic {...state} />;
  const current = stepIndex >= 0 ? steps[stepIndex] : null;
  const selectedStep = steps.find((s) => s.partId === selected);
  const maxOpen = config.family === "door" ? config.parameters.maxOpenDegrees : 0;

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid={`viewer-family-${config.family}`}>
      <div className="relative aspect-[4/5] overflow-hidden border border-border bg-card"
        onPointerEnter={(e) => { if (e.pointerType === "mouse") hoverExplode(100); }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") hoverExplode(0); }}>
        <div tabIndex={0} role="application" aria-label={`Interactive ${FAMILY_NAME[config.family].toLowerCase()} concept. Drag or use arrow keys to orbit, plus and minus to zoom.`}
          className="h-full w-full touch-pan-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={() => { drag.current = null; }} onWheel={onWheel} onKeyDown={onKey}
          data-testid="canvas-family-animation">
          {glOk ? (
            <GLBoundary fallback={fallback}>
              <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 35, near: 0.05, far: 100 }} onPointerMissed={() => setSelected(null)}>
                <FamilyScene {...state} />
              </Canvas>
            </GLBoundary>
          ) : fallback}
        </div>
        <span className="pointer-events-none absolute left-2 top-2 bg-background px-2 py-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground" data-testid="text-family-label">
          {FAMILY_NAME[config.family]} · Illustrative concept · Rev {config.revision}
        </span>
      </div>
      <p className="text-xs text-muted-foreground" data-testid="text-family-parameters">
        {paramSummary(config)}. Illustrative concept, not a fabrication drawing — proportions are visual only and no real dimensions are shown.
        {config.family === "lighting" && " Light beams are symbolic, not electrical or installation guidance."}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="icon" variant="outline" aria-label={playing ? "Pause animation" : "Play animation"} onClick={togglePlay} data-testid="button-family-play">
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <Button type="button" size="icon" variant="outline" aria-label="Reset view" onClick={reset} data-testid="button-family-reset"><RotateCcw aria-hidden="true" /></Button>
        <Button type="button" size="sm" variant={isolate ? "default" : "outline"} aria-pressed={isolate} disabled={!selected} onClick={() => setIsolate((v) => !v)} data-testid="button-family-isolate">
          <Focus aria-hidden="true" /> Isolate
        </Button>
        {(Object.keys(VIEWS) as View[]).map((v) => (
          <Button key={v} type="button" size="sm" variant="ghost" onClick={() => goView(VIEWS[v])} data-testid={`button-family-view-${v}`}>{v[0].toUpperCase() + v.slice(1)}</Button>
        ))}
        {config.family === "lighting" && (
          <label className="ml-auto flex items-center gap-2 text-xs">
            <Switch checked={lightOn} onCheckedChange={(value) => { stopPlay(); setLightOn(value); }} data-testid="switch-family-light" /> Light
          </label>
        )}
      </div>

      <div className="grid gap-3">
        <label className="grid gap-2 text-xs font-medium">
          <span className="flex justify-between"><span>Explode parts</span><span className="font-mono text-muted-foreground">{Math.round(explode)}%</span></span>
          <Slider min={0} max={100} step={1} value={[explode]} onValueChange={([v]) => scrub(v)} aria-label="Explode parts" data-testid="slider-family-explode" />
        </label>
        {maxOpen > 0 && (
          <label className="grid gap-2 text-xs font-medium">
            <span className="flex justify-between"><span>Open door</span><span className="font-mono text-muted-foreground">{Math.round(openDeg)}°</span></span>
            <Slider min={0} max={maxOpen} step={1} value={[openDeg]} onValueChange={([v]) => { stopPlay(); setOpenDeg(v); }} aria-label="Open door" data-testid="slider-family-open" />
          </label>
        )}
      </div>

      {config.components.length > 0 && (
        <section className="space-y-2" aria-label="Real detail photos">
          <h3 className="text-sm font-semibold">Design details</h3>
          <div className="grid grid-cols-2 gap-2">
            {config.components.map((component, index) => (
              <button key={component.id} type="button" onClick={() => pick(component.partId)}
                aria-pressed={selected === component.partId} data-testid={`button-family-component-${component.id}`}
                className={`group min-w-0 overflow-hidden border bg-card p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${selected === component.partId ? "border-primary" : "border-border"}`}>
                <img src={component.imageUrl} alt={`${component.title} on ${config.partLabels[component.partId]}`}
                  className="aspect-video w-full bg-background object-contain transition-transform duration-200 motion-reduce:transition-none group-hover:scale-[1.025]" />
                <span className="mt-2 block truncate text-xs font-semibold">{component.title}</span>
                {component.description && <span className="mt-1 block text-xs text-muted-foreground">{component.description}</span>}
                <span className="mt-1 block text-[10px] uppercase tracking-wide text-primary">{config.partLabels[component.partId]} · Detail {index + 1}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Select part">
        {(Object.keys(config.partLabels) as AnimationPart[]).map((id) => (
          <Button key={id} type="button" size="sm" variant={selected === id ? "default" : "outline"} aria-pressed={selected === id} onClick={() => pick(id)} data-testid={`button-family-part-${id}`}>
            {config.partLabels[id]}
          </Button>
        ))}
      </div>

      <div className="border-t border-border pt-3" aria-live="polite">
        <div className="flex items-center justify-between gap-2">
          <Button type="button" size="icon" variant="ghost" aria-label="Previous step" disabled={stepIndex <= 0} onClick={() => goStep(stepIndex - 1)} data-testid="button-family-prev"><ChevronLeft aria-hidden="true" /></Button>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground" data-testid="text-family-step">
            {current ? `Step ${stepIndex + 1} of ${steps.length} · ${config.partLabels[current.partId]}` : `${steps.length} assembly steps`}
          </p>
          <Button type="button" size="icon" variant="ghost" aria-label="Next step" disabled={stepIndex >= steps.length - 1} onClick={() => goStep(stepIndex + 1)} data-testid="button-family-next"><ChevronRight aria-hidden="true" /></Button>
        </div>
        <div className="mt-2 min-h-12" data-testid="text-family-explanation">
          {selected ? (
            <>
              <p className="font-sans text-sm font-semibold">{selectedStep?.title || config.partLabels[selected]}</p>
              <p className="text-xs text-muted-foreground">{selectedStep?.description || "Illustrative component of this concept."}</p>
            </>
          ) : <p className="text-xs text-muted-foreground">Tap a part or use Next to walk through how this concept comes together.</p>}
        </div>
      </div>
    </div>
  );
}
