import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { DoorOpen, Fence, Home, Lamp, LayoutGrid, Maximize2, Minus, Plus, TrendingUp } from "lucide-react";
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
  onHotspot: (id: string) => void;
};

/** Image and hotspots live in one plane sized by cover-scale * zoom, so they always stay aligned. */
export function SceneViewer({ scene, activeCategory, onHotspot }: Props) {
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

  const cover = Math.max(size.w / natural.w, size.h / natural.h) || 1;
  const pw = natural.w * cover * zoom;
  const ph = natural.h * cover * zoom;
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

  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false };
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = true;
    if (d.moved) setPan(clamp({ x: d.px + dx, y: d.py + dy }));
  };
  const up = () => { drag.current = null; };

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-none select-none overflow-hidden bg-secondary"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={up}
      onWheel={(e) => setZ(zoom + (e.deltaY < 0 ? 0.2 : -0.2))}
    >
      <div
        className="absolute left-1/2 top-1/2"
        style={{ width: pw, height: ph, transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))` }}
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
        {scene.hotspots.filter((h) => h.visible).map((h) => (
          <button
            key={h.id}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onHotspot(h.id)}
            aria-label={`Explore ${h.label}`}
            className={`absolute z-10 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border bg-background text-xs font-semibold text-foreground shadow-md transition-transform hover:scale-105 ${activeCategory === h.id ? "border-primary ring-2 ring-ring" : "border-border"}`}
            style={{
              left: `${Math.max(0, Math.min(100, h.x))}%`,
              top: `${Math.max(0, Math.min(100, h.y))}%`,
              visibility: (size.w - pw) / 2 + pan.x + pw * h.x / 100 < 20
                || (size.w - pw) / 2 + pan.x + pw * h.x / 100 > size.w - 20
                ? "hidden" : "visible",
            }}
          >
            {(() => { const Icon = pinIcon(h.label); return <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-foreground"><Icon className="h-3.5 w-3.5" aria-hidden="true" /></span>; })()}
            <span className={`absolute top-1/2 -z-10 -translate-y-1/2 whitespace-nowrap rounded-r-md border border-l-0 border-border bg-background py-1.5 pl-3 pr-3 ${((size.w - pw) / 2 + pan.x + pw * h.x / 100) > size.w - 125 ? "right-6 rounded-l-md pr-3" : "left-6"}`}>{h.label}</span>
          </button>
        ))}
      </div>
      {failed && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background p-6 text-center">
          <p className="max-w-sm text-sm text-muted-foreground">This showroom scene image is unavailable right now. Please try another scene or come back shortly.</p>
        </div>
      )}
      {!failed && size.w > 0 && (
        <div className="absolute bottom-6 right-16 z-20 hidden h-16 w-28 overflow-hidden rounded-md border border-border bg-background shadow-md md:block" aria-hidden="true">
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
      <div className="absolute bottom-24 right-3 z-20 flex flex-col gap-1 md:bottom-6" onPointerDown={(e) => e.stopPropagation()}>
        <Button size="icon" variant="outline" aria-label="Reset view" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}><Home /></Button>
        {canFullscreen && (
          <Button size="icon" variant="outline" aria-label="Toggle full screen" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen().catch(() => undefined); }}><Maximize2 /></Button>
        )}
        <Button size="icon" variant="outline" aria-label="Zoom in" onClick={() => setZ(zoom + 0.4)}><Plus /></Button>
        <Button size="icon" variant="outline" aria-label="Zoom out" onClick={() => setZ(zoom - 0.4)}><Minus /></Button>
      </div>
    </div>
  );
}
