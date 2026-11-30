import { Component, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, KeyboardEvent, PointerEvent, WheelEvent } from "react";
import { Canvas } from "@react-three/fiber";
import { gsap } from "gsap";
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Focus } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Slider } from "@workspace/iron-transformation-design-system/components/ui/slider";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";
import type { PilotConfig } from "./model";
import { GateScene, ORBIT_LIMITS, VIEWS, type Orbit, type PartId } from "./gate-pilot/GateScene";
import { GateSchematic } from "./gate-pilot/GateSchematic";

const PART_LABELS: Record<PartId, string> = { frame: "Frame", pickets: "Spear pickets", rings: "Ring motif", hardware: "Hinges and latch" };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

class GLBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}

export function GatePilotViewer({ pilot }: { pilot: PilotConfig }) {
  const reduce = useMemo(() => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches, []);
  const glOk = useMemo(() => typeof document !== "undefined" && hasWebGL(), []);
  const steps = pilot.steps;
  const [explode, setExplode] = useState(0);
  const [openDeg, setOpenDeg] = useState(0);
  const [orbit, setOrbit] = useState<Orbit>(VIEWS.front);
  const [selected, setSelected] = useState<PartId | null>(null);
  const [isolate, setIsolate] = useState(false);
  const [stepIndex, setStepIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [showDims, setShowDims] = useState(false);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const camTween = useRef<gsap.core.Tween | null>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const proxy = useRef({ explode: 0 });

  const stopPlay = () => { tl.current?.kill(); tl.current = null; setPlaying(false); };
  useEffect(() => () => { tl.current?.kill(); camTween.current?.kill(); }, []);

  const scrub = (v: number) => { stopPlay(); proxy.current.explode = v; setExplode(v); };

  const togglePlay = () => {
    if (playing) { stopPlay(); return; }
    if (reduce) { scrub(explode > 50 ? 0 : 100); return; }
    proxy.current.explode = explode;
    const update = () => setExplode(Math.round(proxy.current.explode * 10) / 10);
    tl.current = gsap.timeline({ repeat: -1, onUpdate: update })
      .to(proxy.current, { explode: 100, duration: 1.8 * (1 - explode / 100) + 0.2, ease: "power2.inOut" })
      .to(proxy.current, { explode: 0, duration: 1.8, ease: "power2.inOut", delay: 0.8 })
      .to({}, { duration: 0.6 });
    setPlaying(true);
  };

  const goView = (target: Orbit) => {
    camTween.current?.kill();
    if (reduce) { setOrbit(target); return; }
    const p = { ...orbit };
    camTween.current = gsap.to(p, { ...target, duration: 0.7, ease: "power2.out", onUpdate: () => setOrbit({ ...p }) });
  };

  const goStep = (i: number) => {
    const s = steps[i];
    if (!s) return;
    setStepIndex(i);
    setSelected(s.id);
    goView(VIEWS[s.cameraViewId]);
  };

  const reset = () => {
    stopPlay(); camTween.current?.kill();
    proxy.current.explode = 0;
    setExplode(0); setOpenDeg(0); setOrbit(VIEWS.front); setSelected(null); setIsolate(false); setStepIndex(-1);
  };

  const nudge = (daz: number, del: number, ddist = 0) => {
    camTween.current?.kill();
    setOrbit((o) => ({
      az: clamp(o.az + daz, -ORBIT_LIMITS.az, ORBIT_LIMITS.az),
      el: clamp(o.el + del, ORBIT_LIMITS.elMin, ORBIT_LIMITS.elMax),
      dist: clamp(o.dist + ddist, ORBIT_LIMITS.distMin, ORBIT_LIMITS.distMax),
    }));
  };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "touch" && !e.isPrimary) return;
    drag.current = { x: e.clientX, y: e.clientY };
  };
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
    const map: Record<string, [number, number, number]> = {
      ArrowLeft: [0.1, 0, 0], ArrowRight: [-0.1, 0, 0], ArrowUp: [0, 0.08, 0], ArrowDown: [0, -0.08, 0], "+": [0, 0, -0.08], "=": [0, 0, -0.08], "-": [0, 0, 0.08],
    };
    const m = map[e.key];
    if (m) { e.preventDefault(); nudge(...m); }
  };

  const current = stepIndex >= 0 ? steps[stepIndex] : null;
  const selectedStep = steps.find((s) => s.id === selected);
  const ratio = (pilot.widthRatio / pilot.heightRatio).toFixed(2);
  const schematic = <GateSchematic pilot={pilot} explode={explode} openDeg={openDeg} selected={selected} isolate={isolate}
    onPick={(id) => { setSelected(id); setStepIndex(steps.findIndex((s) => s.id === id)); }} />;

  return (
    <div className="flex min-w-0 flex-col gap-3" data-testid="viewer-gate-pilot">
      <div className="relative aspect-[4/5] overflow-hidden border border-border bg-card">
        {glOk ? (
          <GLBoundary fallback={schematic}>
            <div
              tabIndex={0}
              role="application"
              aria-label="Interactive gate model. Drag or use arrow keys to orbit, plus and minus to zoom."
              className="h-full w-full touch-pan-y focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={() => { drag.current = null; }}
              onWheel={onWheel}
              onKeyDown={onKey}
              data-testid="canvas-gate-pilot"
            >
              <Canvas frameloop="demand" dpr={[1, 2]} camera={{ fov: 35, near: 0.1, far: 100 }} onPointerMissed={() => setSelected(null)}>
                <GateScene pilot={pilot} explode={explode} openDeg={openDeg} orbit={orbit} selected={selected} isolate={isolate}
                  onPick={(id) => { setSelected(id); setStepIndex(steps.findIndex((s) => s.id === id)); }} />
              </Canvas>
            </div>
          </GLBoundary>
        ) : schematic}
        <span className="pointer-events-none absolute left-2 top-2 bg-background px-2 py-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Visual concept · Rev {pilot.revision}
        </span>
        {showDims && (
          <div className="absolute bottom-2 left-2 right-2 bg-background p-2 text-xs shadow-sm" data-testid="text-dimensions-pending">
            <p className="font-mono">Visual proportion W:H ≈ {ratio} : 1</p>
            <p className="text-muted-foreground">Verified dimensions are pending review. This model is illustrative, not a fabrication drawing.</p>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground">Illustrative movement study, not a fabrication drawing. Dimensions and engineering details require review.</p>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="icon" variant="outline" aria-label={playing ? "Pause animation" : "Play animation"} onClick={togglePlay} data-testid="button-pilot-play">
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </Button>
        <Button type="button" size="icon" variant="outline" aria-label="Reset view" onClick={reset} data-testid="button-pilot-reset">
          <RotateCcw aria-hidden="true" />
        </Button>
        <Button type="button" size="sm" variant={isolate ? "default" : "outline"} aria-pressed={isolate} disabled={!selected} onClick={() => setIsolate((v) => !v)} data-testid="button-pilot-isolate">
          <Focus aria-hidden="true" /> Isolate
        </Button>
        <label className="ml-auto flex items-center gap-2 text-xs">
          <Switch checked={showDims} onCheckedChange={setShowDims} data-testid="switch-pilot-dimensions" /> Dimensions
        </label>
      </div>

      <div className="grid gap-3">
        <label className="grid gap-2 text-xs font-medium">
          <span className="flex justify-between"><span>Explode parts</span><span className="font-mono text-muted-foreground">{Math.round(explode)}%</span></span>
          <Slider min={0} max={100} step={1} value={[explode]} onValueChange={([v]) => scrub(v)} aria-label="Explode parts" data-testid="slider-pilot-explode" />
        </label>
        {pilot.maxOpenDegrees > 0 && (
          <label className="grid gap-2 text-xs font-medium">
            <span className="flex justify-between"><span>Open leaves</span><span className="font-mono text-muted-foreground">{openDeg}°</span></span>
            <Slider min={0} max={pilot.maxOpenDegrees} step={1} value={[openDeg]} onValueChange={([v]) => setOpenDeg(v)} aria-label="Open leaves" data-testid="slider-pilot-open" />
          </label>
        )}
      </div>

      {steps.length > 0 && (
        <div className="border-t border-border pt-3" aria-live="polite">
          <div className="flex items-center justify-between gap-2">
            <Button type="button" size="icon" variant="ghost" aria-label="Previous step" disabled={stepIndex <= 0} onClick={() => goStep(stepIndex - 1)} data-testid="button-pilot-prev">
              <ChevronLeft aria-hidden="true" />
            </Button>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground" data-testid="text-pilot-step">
              {current ? `Step ${stepIndex + 1} of ${steps.length} · ${pilot.partLabels?.[current.id] || PART_LABELS[current.id]}` : `${steps.length} steps`}
            </p>
            <Button type="button" size="icon" variant="ghost" aria-label="Next step" disabled={stepIndex >= steps.length - 1} onClick={() => goStep(stepIndex + 1)} data-testid="button-pilot-next">
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
          <div className="mt-2 min-h-12" data-testid="text-pilot-explanation">
            {selected ? (
              <>
                <p className="font-sans text-sm font-semibold">{selectedStep?.title || pilot.partLabels?.[selected] || PART_LABELS[selected]}</p>
                <p className="text-xs text-muted-foreground">{selectedStep?.description || "Illustrative component of the gate concept."}</p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Tap a part of the gate or use Next to walk through how it comes together.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default GatePilotViewer;
