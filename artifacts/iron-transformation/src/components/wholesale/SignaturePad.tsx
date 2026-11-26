import { useEffect, useRef } from "react";
import { Eraser } from "lucide-react";
import type { WholesalePoint } from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";

const WIDTH = 600;
const HEIGHT = 200;
export const MAX_SIGNATURE_POINTS = 2000;

/** Handwritten signature capture. Points are normalized to a 600x200 space. */
export default function SignaturePad({ points, onChange }: { points: WholesalePoint[]; onChange: (points: WholesalePoint[]) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const last = useRef<WholesalePoint | null>(null);
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (points.length === 0) {
      const ctx = canvasRef.current?.getContext("2d");
      ctx?.clearRect(0, 0, WIDTH, HEIGHT);
    }
  }, [points.length]);

  const toPoint = (event: React.PointerEvent<HTMLCanvasElement>): WholesalePoint => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = Math.round(((event.clientX - rect.left) / rect.width) * WIDTH);
    const y = Math.round(((event.clientY - rect.top) / rect.height) * HEIGHT);
    return { x: Math.max(0, Math.min(WIDTH, x)), y: Math.max(0, Math.min(HEIGHT, y)) };
  };

  const draw = (from: WholesalePoint, to: WholesalePoint) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    ctx.strokeStyle = getComputedStyle(canvasRef.current as HTMLCanvasElement).color;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  };

  const add = (point: WholesalePoint) => {
    if (pointsRef.current.length >= MAX_SIGNATURE_POINTS) return;
    const next = [...pointsRef.current, point];
    pointsRef.current = next;
    onChangeRef.current(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <canvas
        ref={canvasRef}
        width={WIDTH}
        height={HEIGHT}
        className="aspect-[3/1] w-full touch-none border bg-background text-foreground"
        aria-label="Firma manuscrita"
        data-testid="canvas-signature"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drawing.current = true;
          const point = toPoint(event);
          last.current = point;
          add(point);
        }}
        onPointerMove={(event) => {
          if (!drawing.current || !last.current) return;
          const point = toPoint(event);
          if (Math.abs(point.x - last.current.x) + Math.abs(point.y - last.current.y) < 3) return;
          draw(last.current, point);
          last.current = point;
          add(point);
        }}
        onPointerUp={() => { drawing.current = false; last.current = null; }}
        onPointerLeave={() => { drawing.current = false; last.current = null; }}
      />
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span data-testid="text-signature-points">{points.length} / {MAX_SIGNATURE_POINTS} puntos</span>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange([])} disabled={!points.length} data-testid="button-clear-signature">
          <Eraser /> Borrar firma
        </Button>
      </div>
    </div>
  );
}
