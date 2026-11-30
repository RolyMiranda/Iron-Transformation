import { useRef, useState, type PointerEvent } from "react";
import { Crosshair } from "lucide-react";
import { DEFAULT_DOOR_SLOT, type DoorSlot, type Scene } from "./showroom-model";

type Props = {
  scene: Scene;
  mobile: boolean;
  zoom: number;
  selectedId: string;
  onSelect: (id: string) => void;
  onMove: (id: string, x: number, y: number) => void;
  onFocusChange: (x: number, y: number) => void;
  doorSlot?: DoorSlot;
  onDoorSlotChange?: (slot: DoorSlot) => void;
  onCommit: () => void;
};

/** Hotspot positions are percentages of the image plane, matching the public viewer. */
export function SceneCanvas({ scene, mobile, zoom, selectedId, onSelect, onMove, onFocusChange, doorSlot = DEFAULT_DOOR_SLOT, onDoorSlotChange, onCommit }: Props) {
  const plane = useRef<HTMLDivElement>(null);
  const dragging = useRef<string | null>(null);
  const draggingFocus = useRef(false);
  const draggingDoor = useRef<{ offsetX: number; offsetY: number } | null>(null);
  const [imageRatio, setImageRatio] = useState(16 / 9);
  const viewportRatio = mobile ? 9 / 16 : imageRatio;
  const planeWidth = Math.max(1, imageRatio / viewportRatio) * 100;
  const planeHeight = planeWidth * viewportRatio / imageRatio;
  const focusX = mobile ? (scene.mobileFocus?.x ?? 50) : 50;
  const focusY = mobile ? (scene.mobileFocus?.y ?? 50) : 50;

  const move = (e: PointerEvent) => {
    const id = dragging.current;
    const el = plane.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
    if (draggingDoor.current && onDoorSlotChange) {
      const { offsetX, offsetY } = draggingDoor.current;
      onDoorSlotChange({
        ...doorSlot,
        x: Math.max(0, Math.min(1 - doorSlot.width, x / 100 - offsetX)),
        y: Math.max(0, Math.min(1 - doorSlot.height, y / 100 - offsetY)),
      });
    } else if (draggingFocus.current) {
      onFocusChange(Math.round(x * 10) / 10, Math.round(y * 10) / 10);
    } else if (id) {
      onMove(id, Math.round(x * 10) / 10, Math.round(y * 10) / 10);
    }
  };
  const end = () => { dragging.current = null; draggingFocus.current = false; draggingDoor.current = null; };

  return (
    <div className="overflow-auto border border-border bg-background p-3">
      <div className={`mx-auto ${mobile ? "max-w-[280px]" : ""}`} style={{ width: `${zoom * 100}%`, minWidth: mobile ? undefined : "100%" }}>
        <div className="relative w-full overflow-hidden" style={{ aspectRatio: viewportRatio }}>
          <div
          ref={plane}
          className="absolute left-1/2 top-1/2 touch-none select-none"
          style={{
            width: `${planeWidth}%`,
            aspectRatio: imageRatio,
            left: `${50 + ((50 - focusX) * planeWidth) / 100}%`,
            top: `${50 + ((50 - focusY) * planeHeight) / 100}%`,
            transform: "translate(-50%, -50%)",
          }}
          onPointerMove={move}
          onPointerUp={end}
          onPointerLeave={end}
        >
          {scene.imageUrl ? (
            <img key={scene.imageUrl} src={scene.imageUrl} alt={scene.title} draggable={false} className="absolute inset-0 h-full w-full" onLoad={(event) => {
              if (event.currentTarget.naturalHeight) setImageRatio(event.currentTarget.naturalWidth / event.currentTarget.naturalHeight);
            }} />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-secondary text-[11px] text-muted-foreground">Sube una imagen de fondo</div>
          )}
          {scene.id === "lobby" && onDoorSlotChange && (
            <button
              type="button"
              aria-label="Arrastrar el área de vista previa de puertas"
              title="Arrastra para mover el área de vista previa de puertas"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const r = plane.current?.getBoundingClientRect();
                if (!r) return;
                onCommit();
                draggingDoor.current = {
                  offsetX: ((e.clientX - r.left) / r.width) - doorSlot.x,
                  offsetY: ((e.clientY - r.top) / r.height) - doorSlot.y,
                };
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerUp={end}
              onPointerCancel={end}
              className="absolute z-[5] cursor-move touch-none border-2 border-dashed border-primary bg-primary/15 text-[9px] font-bold text-primary-foreground shadow-sm"
              style={{ left: `${doorSlot.x * 100}%`, top: `${doorSlot.y * 100}%`, width: `${doorSlot.width * 100}%`, height: `${doorSlot.height * 100}%` }}
            >
              <span className="absolute left-1 top-1 bg-primary px-1 py-0.5 text-primary-foreground">Puerta</span>
            </button>
          )}
          {scene.hotspots.map((h) => (
            <button
              key={h.id}
              type="button"
              aria-label={`Punto ${h.label}`}
              onPointerDown={(e) => { e.preventDefault(); onSelect(h.id); onCommit(); dragging.current = h.id; (e.target as HTMLElement).setPointerCapture?.(e.pointerId); }}
              className={`absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-grab place-items-center ${h.visible ? "" : "opacity-40"}`}
              style={{ left: `${h.x}%`, top: `${h.y}%` }}
            >
              <span className={`h-5 w-5 border-2 bg-primary ${h.id === selectedId ? "border-foreground ring-2 ring-primary" : "border-border"}`} />
              <span className="absolute left-full ml-1 whitespace-nowrap bg-background/90 px-1.5 py-0.5 text-[10px] text-foreground">{h.label}</span>
            </button>
          ))}
          {mobile && (
            <button
              type="button"
              aria-label="Arrastrar punto de enfoque para móvil"
              title="Arrastra para elegir el enfoque móvil"
              onPointerDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onCommit();
                draggingFocus.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => { if (draggingFocus.current) move(e); }}
              onPointerUp={end}
              onPointerCancel={end}
              className="absolute z-20 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-background bg-primary text-primary-foreground shadow-lg"
              style={{ left: `${focusX}%`, top: `${focusY}%` }}
            >
              <Crosshair className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
