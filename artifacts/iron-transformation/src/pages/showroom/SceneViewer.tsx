import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { DoorOpen, Fence, Lamp, LayoutGrid, Maximize2, Minus, Plus, RotateCcw, Scan, SlidersHorizontal, TrendingUp } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { DEFAULT_DOOR_SLOT, type ShowroomDoorSlot, type ShowroomProduct, type ShowroomScene, type ShowroomVisualSettings } from "./model";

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
  doorProduct?: ShowroomProduct | null;
  doorSlot?: ShowroomDoorSlot;
  visualSettings?: ShowroomVisualSettings;
  motionEnabled?: boolean;
  studioLabel?: string;
  onOpenStudio?: () => void;
  onSwipeScene?: (direction: -1 | 1) => void;
};

/** Image and hotspots share one full-bleed image plane, matching the ZIP showroom layout. */
export function SceneViewer({
  scene, activeCategory, cameraFocusId, onHotspot, interactive = true, controlsVisible = true,
  doorProduct, doorSlot = DEFAULT_DOOR_SLOT, visualSettings, motionEnabled = false,
  studioLabel = "Visual studio", onOpenStudio, onSwipeScene,
}: Props) {
  const reducedMotion = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [natural, setNatural] = useState({ w: 16, h: 9 });
  const [zoom, setZoom] = useState(1);
  const [fitImage, setFitImage] = useState(false);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [pointer, setPointer] = useState<{ x: number; y: number; inside: boolean }>({ x: 0, y: 0, inside: false });
  const [sensorOffset, setSensorOffset] = useState({ x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const parallaxXValue = useMotionValue(0);
  const parallaxYValue = useMotionValue(0);
  const parallaxScaleValue = useMotionValue(1);
  const smoothParallaxX = useSpring(parallaxXValue, { stiffness: 110, damping: 25, mass: 0.65 });
  const smoothParallaxY = useSpring(parallaxYValue, { stiffness: 110, damping: 25, mass: 0.65 });
  const smoothParallaxScale = useSpring(parallaxScaleValue, { stiffness: 110, damping: 25, mass: 0.65 });
  const canFullscreen = typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
  const drag = useRef<{ x: number; y: number; px: number; py: number; moved: boolean; pointerType: string } | null>(null);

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
    setPointer({ x: 0, y: 0, inside: false });
    setNatural({ w: 16, h: 9 });
    setFailed(false);
  }, [scene.id]);

  useEffect(() => {
    if (!motionEnabled || reducedMotion) {
      setSensorOffset({ x: 0, y: 0 });
      return;
    }
    const onOrientation = (event: DeviceOrientationEvent) => {
      setSensorOffset({
        x: Math.max(-16, Math.min(16, (event.gamma ?? 0) / -3)),
        y: Math.max(-10, Math.min(10, ((event.beta ?? 45) - 45) / -4)),
      });
    };
    window.addEventListener("deviceorientation", onOrientation);
    return () => window.removeEventListener("deviceorientation", onOrientation);
  }, [motionEnabled, reducedMotion]);

  useEffect(() => {
    if (
      !interactive
      || (!visualSettings?.parallax && !visualSettings?.metalShine && !visualSettings?.magnifier)
      || !window.matchMedia("(hover: hover) and (pointer: fine)").matches
    ) return;
    const onPointerMove = (event: globalThis.PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = box.current?.getBoundingClientRect();
      if (!rect) return;
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      setPointer((current) => {
        if (current.x === x && current.y === y && current.inside === inside) return current;
        return { x, y, inside };
      });
    };
    const onWindowBlur = () => setPointer((current) => ({ ...current, inside: false }));
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("blur", onWindowBlur);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onWindowBlur);
    };
  }, [interactive, visualSettings?.parallax, visualSettings?.metalShine, visualSettings?.magnifier]);

  // Fill the viewport like the supplied ZIP. The image stays at its natural
  // aspect ratio; only viewport edges crop when the screen has a different ratio.
  const cover = (fitImage ? Math.min(size.w / natural.w, size.h / natural.h) : Math.max(size.w / natural.w, size.h / natural.h)) || 1;
  const pw = natural.w * cover * zoom;
  const ph = natural.h * cover * zoom;
  const imageCenterY = fitImage
    ? size.h / 2
    : size.w < 768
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
    if (fitImage) {
      setPan({ x: 0, y: 0 });
      return;
    }
    if (size.w >= 768 || cameraFocusId) return;
    const focusX = (scene.mobileFocus?.x ?? 50) / 100;
    const focusY = (scene.mobileFocus?.y ?? 50) / 100;
    const targetX = pw * (0.5 - focusX);
    const targetY = size.h / 2 - imageCenterY + ph / 2 - ph * focusY;
    setPan(clamp({ x: targetX, y: targetY }));
  }, [scene.id, scene.mobileFocus?.x, scene.mobileFocus?.y, cameraFocusId, size.w, size.h, pw, ph, imageCenterY, fitImage]);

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

  useEffect(() => {
    if (!interactive) return;
    const onCommand = (event: Event) => {
      const command = (event as CustomEvent<string>).detail;
      if (command === "zoom-in") setZ(zoom + 0.4);
      if (command === "zoom-out") setZ(zoom - 0.4);
      if (command === "reset-view") resetView();
      if (command === "fullscreen") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => undefined);
      }
    };
    window.addEventListener("showroom:scene-command", onCommand);
    return () => window.removeEventListener("showroom:scene-command", onCommand);
  }, [interactive, zoom, pan, size, natural, scene.mobileFocus?.x, scene.mobileFocus?.y]);

  const down = (e: PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y, moved: false, pointerType: e.pointerType };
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
  const up = (e: PointerEvent) => {
    const d = drag.current;
    if (d?.pointerType === "touch" && zoom <= 1.05 && onSwipeScene) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (Math.abs(dx) > 70 && Math.abs(dy) < 75) onSwipeScene(dx < 0 ? 1 : -1);
    }
    drag.current = null;
  };
  const stopDrag = () => { drag.current = null; };
  const normalizedPointerX = pointer.inside ? pointer.x / Math.max(1, size.w) - 0.5 : 0;
  const normalizedPointerY = pointer.inside ? pointer.y / Math.max(1, size.h) - 0.5 : 0;
  const pointerParallaxOn = !reducedMotion && !!visualSettings?.parallax;
  const parallaxX = (pointerParallaxOn ? Math.max(-7, Math.min(7, normalizedPointerX * -14)) : 0) + sensorOffset.x;
  const parallaxY = (pointerParallaxOn ? Math.max(-4.5, Math.min(4.5, normalizedPointerY * -9)) : 0) + sensorOffset.y;
  const parallaxScale = !reducedMotion && (pointerParallaxOn && pointer.inside || motionEnabled)
    ? 1 + Math.min(1, Math.max(
      Math.abs(normalizedPointerX),
      Math.abs(normalizedPointerY),
      Math.abs(sensorOffset.x) / 16,
      Math.abs(sensorOffset.y) / 10,
    )) * 0.05
    : 1;
  useEffect(() => {
    parallaxXValue.set(parallaxX);
    parallaxYValue.set(parallaxY);
    parallaxScaleValue.set(parallaxScale);
  }, [parallaxX, parallaxY, parallaxScale, parallaxXValue, parallaxYValue, parallaxScaleValue]);
  const displayImageLeft = (size.w - pw) / 2 + pan.x + parallaxX;
  const displayImageTop = imageCenterY - ph / 2 + pan.y + parallaxY;
  const doorImage = doorProduct?.imageUrls?.find(Boolean);
  const doorFilter: Record<ShowroomVisualSettings["finish"], string> = {
    black: "brightness(.72) contrast(1.12) saturate(.55)",
    graphite: "grayscale(.9) brightness(.78) contrast(1.08)",
    bronze: "sepia(.68) saturate(1.35) hue-rotate(-14deg) brightness(.82)",
    white: "grayscale(1) brightness(1.7) contrast(.72)",
    wood: "sepia(.9) saturate(1.35) hue-rotate(-17deg) brightness(.84)",
  };
  const time = visualSettings?.timeOfDay ?? 0;
  const sunset = Math.max(0, Math.min(1, (time - 22) / 48));
  const night = Math.max(0, Math.min(1, (time - 52) / 48));
  const sceneFilter = `sepia(${Math.max(0.28 * sunset, 0.12 * night)}) saturate(${1 + 0.18 * sunset - 0.25 * night}) brightness(${1 - 0.34 * night}) contrast(${1 + 0.08 * night})`;

  return (
    <div
      ref={box}
      className="absolute inset-0 touch-pan-y select-none overflow-hidden bg-secondary"
      aria-hidden={!interactive}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={stopDrag}
      onPointerLeave={(e) => { setPointer((current) => ({ ...current, inside: false })); if (e.pointerType !== "touch") stopDrag(); }}
    >
      <div
        className="absolute left-1/2"
        style={{ top: imageCenterY, width: pw, height: ph, transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px))` }}
      >
        <motion.div className="absolute inset-0" style={{ x: smoothParallaxX, y: smoothParallaxY, scale: smoothParallaxScale }}>
          <img
            key={scene.id}
            src={scene.imageUrl}
            alt={`${scene.title} showroom scene`}
            draggable={false}
            className="absolute inset-0 h-full w-full"
            style={{ filter: sceneFilter }}
            onError={() => setFailed(true)}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth) setNatural({ w: img.naturalWidth, h: img.naturalHeight });
            }}
          />
          {scene.id === "lobby" && doorImage && (
            <div
              className="absolute z-[2] overflow-hidden"
              data-testid="showroom-door-preview"
              style={{
                left: `${doorSlot.x * 100}%`,
                top: `${doorSlot.y * 100}%`,
                width: `${doorSlot.width * 100}%`,
                height: `${doorSlot.height * 100}%`,
              }}
            >
              <svg className="absolute inset-0 h-full w-full" viewBox={`${doorSlot.x * 1672} ${doorSlot.y * 941} ${doorSlot.width * 1672} ${doorSlot.height * 941}`} preserveAspectRatio="none" style={{ filter: sceneFilter }} aria-hidden="true">
                <image href={scene.imageUrl} width="1672" height="941" preserveAspectRatio="none" />
              </svg>
              <img
                src={doorImage}
                alt={doorProduct?.name ?? "Door catalog preview"}
                className="absolute inset-0 h-full w-full object-fill"
                style={{ mixBlendMode: "multiply", filter: `${doorFilter[visualSettings?.finish ?? "black"]} ${sceneFilter}` }}
              />
            </div>
          )}
          {scene.hotspots.filter((h) => h.visible).map((h, index) => {
            const Icon = pinIcon(h.label);
            const screenX = (size.w - pw) / 2 + pan.x + pw * h.x / 100 + parallaxX;
            const screenY = imageCenterY - ph / 2 + pan.y + ph * h.y / 100 + parallaxY;
            const labelOnLeft = screenX > size.w - 150;
            // Keep low-row names above their markers, out of the quote dock
            // and category navigation. The marker stays on its saved image point.
            const labelAbove = scene.id === "luminaires" || screenY > size.h - 320;
            return (
              <div
                key={h.id}
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
                style={{
                  left: `${Math.max(0, Math.min(100, h.x))}%`,
                  top: `${Math.max(0, Math.min(100, h.y))}%`,
                  visibility: screenX < 24 || screenX > size.w - 24 || screenY < 24 || screenY > size.h - 24 ? "hidden" : "visible",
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
                  className="group relative flex items-center gap-0 rounded-none text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {labelAbove && (
                    <span className={`absolute bottom-full left-1/2 flex -translate-x-1/2 flex-col items-center ${size.h < 650 ? "mb-16" : "mb-3"}`}>
                      <span className="w-max max-w-28 whitespace-normal border border-border bg-background px-2 py-2 text-center text-xs font-bold leading-snug text-foreground shadow-md sm:max-w-32 sm:text-sm">{h.label}</span>
                      <span className="h-3 w-px bg-primary" aria-hidden="true" />
                    </span>
                  )}
                  {!labelAbove && labelOnLeft && <><span className="whitespace-nowrap border border-border bg-background/95 px-2 py-1.5 text-xs font-bold text-foreground shadow-md backdrop-blur-sm sm:px-4 sm:py-2.5 sm:text-sm">{h.label}</span><span className="h-px w-3 bg-primary" aria-hidden="true" /></>}
                  <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] border-background bg-primary text-primary-foreground shadow-lg transition-shadow sm:h-12 sm:w-12 ${activeCategory === h.id ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : ""}`}>
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                    {!reducedMotion && <span className="pointer-events-none absolute inset-0 rounded-full border border-primary motion-safe:animate-ping motion-safe:[animation-duration:1.8s] motion-safe:[animation-iteration-count:1]" aria-hidden="true" />}
                  </span>
                  {!labelAbove && !labelOnLeft && <><span className="h-px w-3 bg-primary" aria-hidden="true" /><span className="whitespace-nowrap border border-border bg-background/95 px-2 py-1.5 text-xs font-bold text-foreground shadow-md backdrop-blur-sm sm:px-4 sm:py-2.5 sm:text-sm">{h.label}</span></>}
                </motion.button>
              </div>
            );
          })}
        </motion.div>
      </div>
      {visualSettings?.metalShine && pointer.inside && !reducedMotion && (
        <div
          className="pointer-events-none absolute inset-0 z-[5]"
          style={{
            background: `radial-gradient(circle 260px at ${pointer.x}px ${pointer.y}px, rgb(255 255 255 / 32%), transparent 72%)`,
            mixBlendMode: "soft-light",
          }}
          aria-hidden="true"
        />
      )}
      {failed && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background p-6 text-center">
          <p className="max-w-sm text-sm text-muted-foreground">This showroom scene image is unavailable right now. Please try another scene or come back shortly.</p>
        </div>
      )}
      {visualSettings?.magnifier && pointer.inside && !reducedMotion && size.w > 0 && (
        <div
          className="pointer-events-none absolute z-30 h-36 w-36 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-4 border-primary bg-background shadow-2xl sm:h-44 sm:w-44"
          style={{
            left: Math.max(90, Math.min(size.w - 90, pointer.x)),
            top: Math.max(90, Math.min(size.h - 90, pointer.y)),
            backgroundImage: `url("${scene.imageUrl}")`,
            backgroundSize: `${pw * 2}px ${ph * 2}px`,
            backgroundPosition: `${-(pointer.x - displayImageLeft) * 2}px ${-(pointer.y - displayImageTop) * 2}px`,
          }}
          aria-hidden="true"
        />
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
      {controlsVisible && <div className="absolute right-3 top-3 z-20 hidden flex-row gap-1.5 md:flex md:bottom-64 md:top-auto md:flex-col" onPointerDown={(e) => e.stopPropagation()} data-showroom-no-scene-step>
        {onOpenStudio && <Button size="icon" variant="outline" className="h-12 w-12 border-border bg-background/95 shadow-md backdrop-blur-sm" aria-label={studioLabel} title={studioLabel} onClick={onOpenStudio}><SlidersHorizontal className="h-5 w-5" /></Button>}
        <Button size="icon" variant="outline" className="h-12 w-12 border-border bg-background/95 shadow-md backdrop-blur-sm" aria-label={fitImage ? "Fill screen" : "Show entire image"} title={fitImage ? "Fill screen" : "Show entire image"} aria-pressed={fitImage} onClick={() => { setFitImage((value) => !value); setZoom(1); setPan({ x: 0, y: 0 }); }}><Scan className="h-5 w-5" /></Button>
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
