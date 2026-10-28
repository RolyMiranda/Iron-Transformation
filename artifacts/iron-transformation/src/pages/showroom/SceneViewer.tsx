import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { DoorOpen, Fence, Lamp, LayoutGrid, Maximize2, Minus, Plus, RotateCcw, TrendingUp } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import type { ShowroomScene } from "./model";

function pinIcon(label: string) {
  const l = label.toLowerCase();
  if (l.includes("rail") || l.includes("stair")) return TrendingUp;
  if (l.includes("door")) return DoorOpen;
  if (l.includes("gate") || l.includes("fence")) return Fence;
  if (l.includes("light")) return Lamp;
  return LayoutGrid;
}

type Props = {
  scene: ShowroomScene;
  activeCategory: string;
  cameraFocusId: string;
  onHotspot: (id: string) => void;
  interactive?: boolean;
  controlsVisible?: boolean;
};

/** Image and hotspots share one full-bleed image plane, matching the ZIP showroom layout. */
export function SceneViewer({ scene, activeCategory, cameraFocusId, onHotspot, interactive = true, controlsVisible = true }: Props) {
  const reducedMotion = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState({ w: 16, h: 9 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const canFullscreen = typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setNatural({ w: 16, h: 9 });
    setFailed(false);
  }, [scene.id]);

  // Fill the viewport like the supplied ZIP. The image stays at its natural
  // aspect ratio; only viewport edges crop when the screen has a different ratio.
  const cover = Math.max(size.w / natural.w, size.h / natural.h) || 1;
  const pw = natural.w * cover * zoom;
  const ph = natural.h * cover * zoom;
  const imageCenterY = size.w < 768
    ? Math.max(ph / 2, size.h * 0.24)
    : size.h / 2;
  const clamp = (p: { x: number; y: number }, z = zoom) => {
    const w = natural.w * cover * z;
    const h = natural.h * cover * z;
    const mx = Math.max(0, (w - size.w) / 2);
    const my = Math.max(0, (h - size.h) / 2);
    return { x: Math.max(-mx, Math.min(mx, p.x)), y: Math.max(-my, Math.min(my, p.y)) };
  };
  const setZ = (z: number) => {
    const next = Math.max(1, Math.min(3, z));
    setZoom(next);
    setPan((p) => clamp(p, next));
  };

  useEffect(() => {
    if (!cameraFocusId || size.w >= 768) return;
    const point = scene.hotspots.find((hotspot) => hotspot.id === cameraFocusId && hotspot.visible);
    if (!point) return;
    const targetX = size.w / 2 - (size.w - pw) / 2 - pw * point.x / 100;
    const targetY = size.h / 2 - (imageCenterY - ph / 2) - ph * point.y / 100;
    setPan((current) => clamp({ x: targetX, y: current.y === 0 ? targetY : current.y }));
  }, [cameraFocusId, scene.hotspots, size.w, size.h, pw, ph, imageCenterY]);

  useEffect(() => {
    if (size.w >= 768 || cameraFocusId) return;
    const focusX = (scene.mobileFocus?.x ?? 50) / 100;
    const focusY = (scene.mobileFocus?.y ?? 50) / 100;
    const targetX = pw * (0.5 - focusX);
    const targetY = size.h / 2 - imageCenterY + ph / 2 - ph * focusY;
    setPan(clamp({ x: targetX, y: targetY }));
  }, [scene.id, scene.mobileFocus?.x, scene.mobileFocus?.y, cameraFocusId, size.w, size.h, pw, ph, imageCenterY]);

  const resetView = () => {
    setZoom(1);
    if (size.w < 768) {
      const baseCover = Math.max(size.w / natural.w, size.h / natural.h) || 1;
      const baseWidth = natural.w * baseCover;
      const baseHeight = natural.h * baseCover;
      const focusX = (scene.mobileFocus?.x ?? 50) / 100;
      const focusY = (scene.mobileFocus?.y ?? 50) / 100;
      const centerY = Math.max(baseHeight / 2, size.h * 0.24);
      setPan(clamp({
        x: baseWidth * (0.5 - focusX),
        y: size.h / 2 - centerY + baseHeight / 2 - baseHeight * focusY,
      }, 1));
    } else {
      setPan({ x: 0, y: 0 });
    }
  };

  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (e.pointerType === "touch" && Math.abs(dy) > Math.abs(dx)) return;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    if (d.moved) setPan(clamp({ x: d.px + dx, y: d.py + dy }));
  };
  const up = () => { drag.current = null; };

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-pan-y select-none overflow-hidden bg-secondary"
      aria-hidden={!interactive}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={up}
    >
      <div
        className="absolute left-1/2"
        style={{ top: imageCenterY, width: pw, height: ph, transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))` }}
      >
        <img
          key={scene.id}
          src={scene.imageUrl}
          alt={`${scene.title} showroom scene`}
          draggable={false}
          className="absolute inset-0 h-full w-full"
          onError={() => setFailed(true)}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth) setNatural({ w: img.naturalWidth, h: img.naturalHeight });
          }}
        />
        {scene.hotspots.filter((h) => h.visible).map((h, index) => {
          const Icon = pinIcon(h.label);
          const screenX = (size.w - pw) / 2 + pan.x + pw * h.x / 100;
          const labelOnLeft = screenX > size.w - 150;
          return (
            <div
              key={h.id}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
              style={{
                left: `${Math.max(0, Math.min(100, h.x))}%`,
                top: `${Math.max(0, Math.min(100, h.y))}%`,
                visibility: screenX < 24 || screenX > size.w - 24 ? "hidden" : "visible",
              }}
            >
              <motion.button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => onHotspot(h.id)}
                aria-label={`Explore ${h.label}`}
                aria-pressed={activeCategory === h.id}
                tabIndex={interactive ? 0 : -1}
                initial={reducedMotion ? false : { opacity: 0, scale: 0.78 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: reducedMotion ? 0 : 0.22, delay: reducedMotion ? 0 : Math.min(index * 0.04, 0.16) }}
                whileHover={reducedMotion ? undefined : { scale: 1.04 }}
                whileFocus={reducedMotion ? undefined : { scale: 1.04 }}
                className="group flex items-center gap-0 rounded-none text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                {labelOnLeft && <><span className="whitespace-nowrap border border-border bg-background/95 px-2 py-1.5 text-xs font-bold text-foreground shadow-md backdrop-blur-sm sm:px-4 sm:py-2.5 sm:text-sm">{h.label}</span><span className="h-px w-3 bg-primary" aria-hidden="true" /></>}
                <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] border-background bg-primary text-primary-foreground shadow-lg transition-shadow sm:h-12 sm:w-12 ${activeCategory === h.id ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                  {!reducedMotion && <span className="pointer-events-none absolute inset-0 rounded-full border border-primary motion-safe:animate-ping motion-safe:[animation-duration:1.8s] motion-safe:[animation-iteration-count:1]" aria-hidden="true" />}
                </span>
                {!labelOnLeft && <><span className="h-px w-3 bg-primary" aria-hidden="true" /><span className="whitespace-nowrap border border-border bg-background/95 px-2 py-1.5 text-xs font-bold text-foreground shadow-md backdrop-blur-sm sm:px-4 sm:py-2.5 sm:text-sm">{h.label}</span></>}
              </motion.button>
            </div>
          );
        })}
      </div>
      {failed && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background p-6 text-center">
          <p className="max-w-sm text-sm text-muted-foreground">This showroom scene image is unavailable right now. Please try another scene or come back shortly.</p>
        </div>
      )}
      {controlsVisible && !failed && size.w > 0 && (
        <div className="absolute right-20 top-3 z-20 hidden h-16 w-28 overflow-hidden rounded-md border border-border bg-background shadow-md md:block" aria-hidden="true" data-showroom-no-scene-step>
          <img src={scene.imageUrl} alt="" className="h-full w-full object-cover opacity-70" />
          {scene.hotspots.filter((h) => h.visible).map((h) => (
            <span key={h.id} className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 bg-primary" style={{ left: `${h.x}%`, top: `${h.y}%` }} />
          ))}
          <span
            className="absolute border border-primary"
            style={{
              width: `${Math.min(100, (size.w / pw) * 100)}%`,
              height: `${Math.min(100, (size.h / ph) * 100)}%`,
              left: `${50 - (size.w / pw) * 50 - (pan.x / pw) * 100}%`,
              top: `${50 - (size.h / ph) * 50 - (pan.y / ph) * 100}%`,
            }}
          />
        </div>
      )}
      {controlsVisible && <div className="absolute right-3 top-3 z-20 flex flex-row gap-1.5 md:bottom-3 md:top-auto md:flex-col" onPointerDown={(e) => e.stopPropagation()} data-showroom-no-scene-step>
        <Button size="icon" variant="outline" className="h-12 w-12 border-border bg-background/95 shadow-md backdrop-blur-sm" aria-label="Zoom in" onClick={() => setZ(zoom + 0.4)}><Plus className="h-5 w-5" /></Button>
        <Button size="icon" variant="outline" className="h-12 w-12 border-border bg-background/95 shadow-md backdrop-blur-sm" aria-label="Zoom out" onClick={() => setZ(zoom - 0.4)}><Minus className="h-5 w-5" /></Button>
        <Button size="icon" variant="outline" className="h-12 w-12 border-border bg-background/95 shadow-md backdrop-blur-sm" aria-label="Reset view" onClick={resetView}><RotateCcw className="h-5 w-5" /></Button>
        {canFullscreen && (
          <Button size="icon" variant="outline" className="h-12 w-12 border-border bg-background/95 shadow-md backdrop-blur-sm" aria-label="Toggle full screen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => undefined); }}><Maximize2 className="h-5 w-5" /></Button>
        )}
      </div>}
    </div>
  );
}
