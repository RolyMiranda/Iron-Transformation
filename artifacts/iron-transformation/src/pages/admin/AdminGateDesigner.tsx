import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Download, Save, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";

type Design = {
  id: string;
  version: 3;
  name: string;
  productType: "gate" | "fence" | "railing" | "door";
  width: number;
  height: number;
  frame: number;
  picket: number;
  spacing: number;
  unit: "in" | "mm";
  gateLeaves: 1 | 2;
  topProfile: "flat" | "arched";
  archRise: number;
  sections: number;
  railingRise: number;
  visualStyle: "minimal" | "standard";
  roundMotif: "none" | "circle";
  roundMotifPlacement: "panel" | "between_pickets";
};
type Reference = { id: number; filename: string; contentType: string; projectNumber: string; supported: boolean };

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const apiUrl = (path: string) => `${BASE}/api${path}`;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const formatDimension = (value: number, unit: Design["unit"]): string => {
  if (value < 0) return `−${formatDimension(-value, unit)}`;
  if (unit === "mm") return `${Math.round(value)} mm`;
  const sixteenths = Math.round(value * 16);
  const feet = Math.floor(sixteenths / 192);
  const inches = Math.floor((sixteenths % 192) / 16);
  let numerator = sixteenths % 16;
  let denominator = 16;
  while (numerator && numerator % 2 === 0) { numerator /= 2; denominator /= 2; }
  const fraction = numerator ? ` ${numerator}/${denominator}` : "";
  return feet ? `${feet}'-${inches}${fraction}"` : `${inches}${fraction}"`;
};
const saveFile = (filename: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[char] ?? char);

type Point = { x: number; y: number };
function buildGeometry(design: Design) {
  const width = clamp(design.width, design.unit === "mm" ? 600 : 24, design.unit === "mm" ? 30000 : 1000);
  const height = clamp(design.height, design.unit === "mm" ? 600 : 24, design.unit === "mm" ? 10000 : 240);
  const frame = clamp(design.frame, 0.5, Math.min(width / 4, height / 4));
  const picket = clamp(design.picket, 0.25, 4);
  const polygons: Point[][] = [];
  const lines: [Point, Point][] = [];
  const circles: { cx: number; cy: number; r: number }[] = [];
  const pieces: { part: string; length: number; qty: number }[] = [];
  const rect = (x: number, y: number, w: number, h: number) => polygons.push([{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]);
  const spacingFor = (span: number) => Math.max(design.spacing, design.visualStyle === "minimal" ? span / 8 : 0, picket + 0.1);
  const count = Math.max(0, Math.ceil((width - 2 * frame + picket) / spacingFor(width)) - 1);
  const gap = count ? (width - 2 * frame - count * picket) / (count + 1) : width - 2 * frame;
  const topY = (x: number) => design.topProfile === "arched" && (design.productType === "gate" || design.productType === "door")
    ? -design.archRise * (1 - 4 * (x / width) * (1 - x / width))
    : 0;
  const curvedLength = (left: number, right: number) => {
    let length = 0;
    let previous = { x: left, y: topY(left) };
    for (let i = 1; i <= 16; i++) {
      const x = left + (right - left) * i / 16;
      const next = { x, y: topY(x) };
      length += Math.hypot(next.x - previous.x, next.y - previous.y);
      previous = next;
    }
    return length;
  };
  if (design.productType === "railing") {
    const rise = design.railingRise;
    const bottomLeft = { x: 0, y: height }, bottomRight = { x: width, y: height - rise };
    const topLeft = { x: 0, y: 0 }, topRight = { x: width, y: -rise };
    lines.push([topLeft, topRight], [bottomLeft, bottomRight]);
    const balusters = count || 1;
    for (let i = 1; i <= balusters; i++) {
      const x = i * width / (balusters + 1);
      const y = height - rise * x / width;
      lines.push([{ x, y }, { x, y: y - height }]);
    }
    rect(0, height - frame, frame * 1.5, frame);
    rect(width - frame * 1.5, height - rise - frame, frame * 1.5, frame);
    pieces.push({ part: "Pasamanos inclinado", length: Math.hypot(width, rise), qty: 1 }, { part: "Riel inferior inclinado", length: Math.hypot(width, rise), qty: 1 }, { part: "Barrotes", length: Math.hypot(height, rise / (balusters + 1)), qty: balusters });
  } else {
    const leaves = design.productType === "gate" ? design.gateLeaves : 1;
    const sections = design.productType === "fence" ? Math.round(clamp(design.sections, 1, 20)) : leaves;
    for (let section = 0; section < sections; section++) {
      const left = width * section / sections;
      const right = width * (section + 1) / sections;
      const span = right - left;
      const leftRise = topY(left);
      const rightRise = topY(right);
      rect(left, leftRise, frame, height - leftRise);
      rect(right - frame, rightRise, frame, height - rightRise);
      rect(left + frame, height - frame, Math.max(0, span - 2 * frame), frame);
      const curve = Array.from({ length: 17 }, (_, i) => {
        const x = left + frame + (span - 2 * frame) * i / 16;
        return { x, y: topY(x) };
      });
      const lowerCurve = curve.map((point) => ({ ...point, y: point.y + frame }));
      polygons.push([...curve, ...lowerCurve.reverse()]);
      const n = Math.max(0, Math.ceil((span - 2 * frame + picket) / spacingFor(span)) - 1);
      const free = span - 2 * frame - n * picket;
      const localGap = n ? free / (n + 1) : 0;
      const picketCenters: number[] = [];
      const barLengths: number[] = [];
      for (let i = 0; i < n; i++) {
        const x = left + frame + localGap + i * (picket + localGap);
        const top = Math.max(0, topY(x + picket / 2) + frame);
        rect(x, top, picket, height - frame - top);
        barLengths.push(Math.max(0, height - frame - top));
        picketCenters.push(x + picket / 2);
      }
      let motifCount = 0;
      if (design.roundMotif === "circle" && design.roundMotifPlacement === "panel") {
        const radius = Math.min(span * 0.09, height * 0.12);
        circles.push({ cx: left + span / 2, cy: height * 0.56, r: radius });
        motifCount = 1;
      } else if (design.roundMotif === "circle" && design.roundMotifPlacement === "between_pickets") {
        for (let i = 0; i < picketCenters.length - 1; i++) {
          const radius = Math.min(localGap * 0.32, height * 0.08);
          if (radius > 0) {
            circles.push({ cx: (picketCenters[i] + picketCenters[i + 1]) / 2, cy: height * 0.56, r: radius });
            motifCount++;
          }
        }
      }
      if (motifCount) pieces.push({ part: design.roundMotifPlacement === "panel" ? "Aro decorativo dentro del paño" : "Aros entre barrotes", length: circles.slice(-motifCount).reduce((sum, circle) => sum + Math.PI * 2 * circle.r, 0), qty: motifCount });
      if (design.productType === "fence") rect(right - frame, 0, frame, height);
      if (design.productType === "gate" && leaves === 2) rect(width / 2 - frame / 2, topY(width / 2), frame, height - topY(width / 2));
      if (barLengths.length) for (const length of barLengths) pieces.push({ part: "Barrotes", length, qty: 1 });
      if (design.productType !== "fence") pieces.push({ part: "Postes de marco", length: height, qty: 2 });
      pieces.push({ part: design.topProfile === "arched" ? "Riel superior arqueado" : "Riel superior", length: design.topProfile === "arched" ? curvedLength(left + frame, right - frame) : span - 2 * frame, qty: 1 });
      pieces.push({ part: "Riel inferior", length: span - 2 * frame, qty: 1 });
    }
    if (design.productType === "fence") pieces.push({ part: "Postes", length: height, qty: sections + 1 });
  }
  const totalBars = pieces.filter((piece) => piece.part === "Barrotes").reduce((sum, piece) => sum + piece.qty, 0);
  return { width, height, frame, picket, count: totalBars, gap, pieces, polygons, lines, circles, minY: design.topProfile === "arched" ? -design.archRise : -Math.abs(design.railingRise), maxY: height + Math.abs(design.railingRise) };
}

function optimizeStock(pieces: ReturnType<typeof buildGeometry>["pieces"], unit: Design["unit"]) {
  const stockLength = unit === "in" ? 240 : 6000;
  const kerf = unit === "in" ? 0.125 : 3.2;
  const cuts = pieces.flatMap((piece) => Array.from({ length: piece.qty }, () => piece.length)).sort((a, b) => b - a);
  const bars: number[] = [];
  let oversized = 0;
  for (const length of cuts) {
    if (length > stockLength) { oversized += 1; continue; }
    const index = bars.findIndex((used) => used + length + (used ? kerf : 0) <= stockLength);
    if (index < 0) bars.push(length);
    else bars[index] += length + kerf;
  }
  return { stockLength, kerf, barCount: bars.length, waste: bars.reduce((total, used) => total + stockLength - used, 0), oversized };
}

function buildSvg(geometry: ReturnType<typeof buildGeometry>, unit: Design["unit"]) {
  const padding = Math.max(geometry.width, geometry.height) * 0.2;
  const textSize = Math.max(padding * 0.12, unit === "in" ? 1.4 : 6);
  const viewBox = `${-padding} ${geometry.minY - padding} ${geometry.width + 2 * padding} ${geometry.maxY - geometry.minY + 2 * padding}`;
  const polygons = geometry.polygons.map((points) => `<polygon points="${points.map(({ x, y }) => `${x},${y}`).join(" ")}" fill="#34352f"/>`).join("");
  const lines = geometry.lines.map(([a, b]) => `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`).join("");
  const circles = geometry.circles.map(({ cx, cy, r }) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#34352f" stroke-width="${geometry.frame * 0.45}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Plano paramétrico"><g fill="none" stroke="#34352f" stroke-width="${geometry.frame * 0.6}">${lines}</g>${polygons}${circles}<g fill="none" stroke="#615d54" stroke-width="${Math.max(geometry.width * 0.002, 0.18)}"><line x1="0" y1="${geometry.height + padding * 0.12}" x2="${geometry.width}" y2="${geometry.height + padding * 0.12}"/></g><g fill="#444" font-family="sans-serif" font-size="${textSize}"><text x="${geometry.width / 2}" y="${geometry.height + padding * 0.1}" text-anchor="middle">${formatDimension(geometry.width, unit)}</text><text x="${geometry.width / 2}" y="${geometry.minY - padding * 0.04}" text-anchor="middle">${formatDimension(geometry.height, unit)}</text></g></svg>`;
}

function buildDxf(design: Design, geometry: ReturnType<typeof buildGeometry>) {
  const scale = design.unit === "mm" ? 1 : 25.4;
  const polyEntities = geometry.polygons.map((shape) => {
    const points = [...shape, shape[0]];
    return `0\nLWPOLYLINE\n8\n${design.productType.toUpperCase()}\n90\n${points.length}\n70\n1\n${points.map(({ x, y }) => `10\n${(x * scale).toFixed(4)}\n20\n${(y * scale).toFixed(4)}\n`).join("")}`;
  }).join("");
  const lineEntities = geometry.lines.map(([a, b]) => `0\nLWPOLYLINE\n8\n${design.productType.toUpperCase()}\n90\n2\n70\n0\n10\n${(a.x * scale).toFixed(4)}\n20\n${(a.y * scale).toFixed(4)}\n10\n${(b.x * scale).toFixed(4)}\n20\n${(b.y * scale).toFixed(4)}\n`).join("");
  const circleEntities = geometry.circles.map(({ cx, cy, r }) => `0\nCIRCLE\n8\nORNAMENT\n10\n${(cx * scale).toFixed(4)}\n20\n${(cy * scale).toFixed(4)}\n40\n${(r * scale).toFixed(4)}\n`).join("");
  const entities = polyEntities + lineEntities + circleEntities;
  return `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n${design.unit === "mm" ? 4 : 1}\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities}0\nENDSEC\n0\nEOF\n`;
}

function buildScad(geometry: ReturnType<typeof buildGeometry>, unit: Design["unit"]) {
  const polygons = geometry.polygons.map((shape) => `[${shape.map(({ x, y }) => `[${x.toFixed(3)},${y.toFixed(3)}]`).join(",")}]`).join(",\n");
  const circles = geometry.circles.map(({ cx, cy, r }) => `[${cx.toFixed(3)},${cy.toFixed(3)},${r.toFixed(3)}]`).join(",");
  const depth = Math.max(geometry.frame, 1);
  return `// Modelo paramétrico editable generado desde el diseñador Iron Transformation
// Unidades: ${unit}; validar medidas antes de fabricar.
depth = ${depth.toFixed(3)};
ring_wall = ${Math.max(0.25, geometry.frame * 0.2).toFixed(3)};
front_profiles = [${polygons}];
round_motifs = [${circles}];

for (profile = front_profiles)
  linear_extrude(height=depth) polygon(points=profile);

for (motif = round_motifs)
  translate([motif[0], motif[1], 0])
    linear_extrude(height=depth)
      difference() {
        circle(r=motif[2], $fn=64);
        circle(r=max(0.1, motif[2]-ring_wall), $fn=64);
      }
`;
}

function printPlan(design: Design, geometry: ReturnType<typeof buildGeometry>) {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(design.name)}</title><style>body{font:14px Arial,sans-serif;margin:24px;color:#222}svg{width:100%;max-height:65vh}table{border-collapse:collapse;width:100%;margin-top:20px}th,td{border:1px solid #aaa;padding:7px;text-align:left}@media print{body{margin:12mm}}</style></head><body><h1>${escapeHtml(design.name)}</h1><p>${formatDimension(geometry.width, design.unit)} × ${formatDimension(geometry.height, design.unit)}</p>${buildSvg(geometry, design.unit)}<table><thead><tr><th>Pieza</th><th>Longitud</th><th>Cantidad</th></tr></thead><tbody>${geometry.pieces.map((piece) => `<tr><td>${escapeHtml(piece.part)}</td><td>${formatDimension(piece.length, design.unit)}</td><td>${piece.qty}</td></tr>`).join("")}</tbody></table></body></html>`);
  printWindow.document.close();
  printWindow.onload = () => printWindow.print();
  return true;
}

export default function AdminGateDesigner() {
  const [, setLocation] = useLocation();
  const handleSessionExpired = useCallback(() => setLocation(`/admin/login?returnTo=${encodeURIComponent("/admin/gate-designer")}`), [setLocation]);
  const [design, setDesign] = useState<Design>({ id: "", version: 3, name: "Nuevo diseño", productType: "gate", width: 144, height: 60, frame: 2, picket: 0.75, spacing: 4.75, unit: "in", gateLeaves: 1, topProfile: "flat", archRise: 0, sections: 1, railingRise: 0, visualStyle: "minimal", roundMotif: "none", roundMotifPlacement: "panel" });
  const [saved, setSaved] = useState<Design[]>([]);
  const [references, setReferences] = useState<Reference[]>([]);
  const [selectedReferenceIds, setSelectedReferenceIds] = useState<number[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [proposal, setProposal] = useState<{ proposedModel: Omit<Design, "id">; summary: string; sources: { title: string; url: string }[] } | null>(null);
  const geometry = useMemo(() => buildGeometry(design), [design]);
  const stock = useMemo(() => optimizeStock(geometry.pieces, design.unit), [geometry.pieces, design.unit]);

  useEffect(() => {
    let mounted = true;
    fetch(apiUrl("/admin/gate-designer/designs"), { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { handleSessionExpired(); return null; }
        if (!response.ok) throw new Error(response.status === 403 ? "Solo el administrador general puede abrir el diseñador." : "No se pudieron cargar los diseños.");
        return response.json() as Promise<{ designs: Design[] }>;
      })
      .then((payload) => { if (mounted && payload) setSaved(payload.designs); })
      .catch((reason) => { if (mounted) setError(reason instanceof Error ? reason.message : "No se pudieron cargar los diseños."); })
      .finally(() => { if (mounted) setLoading(false); });
    fetch(apiUrl("/admin/gate-designer/references"), { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        return response.json() as Promise<{ references: Reference[] }>;
      })
      .then((payload) => { if (mounted && payload) setReferences(payload.references); })
      .catch(() => {});
    return () => { mounted = false; };
  }, [handleSessionExpired]);

  const update = (key: keyof Design, value: string) => setDesign((current) => {
    if (key === "unit" && value !== current.unit) {
      const factor = current.unit === "in" ? 25.4 : 1 / 25.4;
      return { ...current, unit: value as Design["unit"], width: current.width * factor, height: current.height * factor, frame: current.frame * factor, picket: current.picket * factor, spacing: current.spacing * factor, archRise: current.archRise * factor, railingRise: current.railingRise * factor };
    }
    if (key === "productType") return { ...current, productType: value as Design["productType"], gateLeaves: 1, topProfile: "flat", archRise: 0, sections: 1, railingRise: 0, roundMotif: value === "railing" ? "none" : current.roundMotif };
    if (key === "topProfile") return { ...current, topProfile: value as Design["topProfile"], archRise: value === "flat" ? 0 : Math.max(current.archRise, current.height * 0.12) };
    if (key === "visualStyle") return { ...current, visualStyle: value as Design["visualStyle"] };
    if (key === "roundMotif") return { ...current, roundMotif: value as Design["roundMotif"] };
    if (key === "roundMotifPlacement") return { ...current, roundMotifPlacement: value as Design["roundMotifPlacement"] };
    if (key === "name") return { ...current, name: value };
    if (key === "gateLeaves") return { ...current, gateLeaves: Number(value) as 1 | 2 };
    return { ...current, [key]: Number(value) };
  });

  const proposeWithAi = async () => {
    if (aiPrompt.trim().length < 2) {
      setError("Describe qué diseño quieres crear o qué cambio quieres hacer.");
      return;
    }
    setAiBusy(true); setError(""); setProposal(null);
    try {
      const { id: _id, ...currentModel } = design;
      const response = await fetch(apiUrl("/admin/gate-designer/assist"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt.trim(), currentModel, referenceIds: selectedReferenceIds }),
      });
      if (response.status === 401) { handleSessionExpired(); return; }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "No se pudo generar la propuesta con IA.");
      setProposal(payload as { proposedModel: Omit<Design, "id">; summary: string; sources: { title: string; url: string }[] });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo generar la propuesta con IA.");
    } finally {
      setAiBusy(false);
    }
  };

  const save = async () => {
    setSaving(true); setError("");
    const { id, ...model } = design;
    const existing = /^\d+$/.test(id);
    try {
      const response = await fetch(apiUrl(existing ? `/admin/gate-designer/designs/${id}` : "/admin/gate-designer/designs"), {
        method: existing ? "PUT" : "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model }),
      });
      if (response.status === 401) { handleSessionExpired(); return; }
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "No se pudo guardar el diseño.");
      const payload = await response.json() as { design: Design };
      setDesign(payload.design);
      setSaved((current) => [payload.design, ...current.filter((item) => item.id !== payload.design.id)]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo guardar el diseño."); }
    finally { setSaving(false); }
  };

  const remove = async (id: string) => {
    setError("");
    try {
      const response = await fetch(apiUrl(`/admin/gate-designer/designs/${id}`), { method: "DELETE", credentials: "include" });
      if (response.status === 401) { handleSessionExpired(); return; }
      if (!response.ok) throw new Error("No se pudo eliminar el diseño guardado.");
      setSaved((current) => current.filter((item) => item.id !== id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo eliminar el diseño."); }
  };

  return (
    <div className="space-y-5" data-testid="admin-gate-designer">
      <Card>
        <CardHeader><CardTitle>Diseñador paramétrico de portones, cercas y barandales</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">Describe el diseño o el cambio. La IA propone un modelo; revisa y aprueba la propuesta antes de que cambie el plano. No sustituye una revisión estructural ni normativa.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <section className="space-y-3 rounded-md border border-border p-4" aria-label="Diseño asistido por IA">
            <label className="text-sm font-medium" htmlFor="gate-designer-ai-prompt">Diseñar o modificar con IA</label>
            <Textarea id="gate-designer-ai-prompt" value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} maxLength={1200} placeholder="Ej.: Portón minimalista con un aro dentro del panel; portón doble con círculos entre barrotes y arco superior." />
            <div className="space-y-2 rounded-md border border-border p-3">
              <p className="text-sm font-medium">Planos de referencia del taller</p>
              {references.length === 0
                ? <p className="text-xs text-muted-foreground">No hay archivos disponibles. <a className="underline underline-offset-2" href={`${BASE}/admin/projects`}>Sube planos en Expedientes</a> y márcalos como Plano o Documento.</p>
                : <div className="max-h-40 space-y-1 overflow-y-auto">{references.map((reference) => <label key={reference.id} className="flex items-start gap-2 text-xs">
                    <input type="checkbox" checked={selectedReferenceIds.includes(reference.id)} disabled={!reference.supported || (!selectedReferenceIds.includes(reference.id) && selectedReferenceIds.length >= 4)} onChange={(event) => setSelectedReferenceIds((current) => event.target.checked ? [...current, reference.id] : current.filter((id) => id !== reference.id))} />
                    <span>{reference.filename} · expediente {reference.projectNumber} · {reference.contentType}{!reference.supported && " · convierte a PDF o DXF para usarlo"}</span>
                  </label>)}</div>}
              <p className="text-xs text-muted-foreground">La IA lee PDF, imágenes, DXF, RTF y texto; convierte DWG con LibreDWG y extrae planos compatibles de ZIP. La conversión DWG puede omitir entidades: compárala con el original antes de fabricar. Otros formatos se conservan en Expedientes y aparecen desactivados.</p>
            </div>
            <Button onClick={() => void proposeWithAi()} disabled={aiBusy}><Sparkles className="mr-2 h-4 w-4" />{aiBusy ? "Preparando propuesta…" : "Generar propuesta con IA"}</Button>
            {proposal && <div className="space-y-3 rounded-md bg-secondary p-3" role="status">
              <p className="text-sm">{proposal.summary}</p>
              {proposal.sources.length > 0 && <div className="space-y-1 text-xs"><p className="font-medium">Referencias consultadas en Internet</p>{proposal.sources.map((source) => <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="block underline underline-offset-2">{source.title}</a>)}</div>}
              <p className="text-xs text-muted-foreground">El modelo actual no cambia hasta que apruebes esta propuesta.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => { setDesign({ ...proposal.proposedModel, id: design.id }); setProposal(null); }}>Aplicar propuesta al plano</Button>
                <Button variant="outline" onClick={() => setProposal(null)}>Descartar</Button>
              </div>
            </div>}
          </section>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="space-y-1 text-xs text-muted-foreground">Tipo de producto
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.productType} onChange={(event) => update("productType", event.target.value)}>
                <option value="gate">Portón</option><option value="door">Puerta</option><option value="fence">Cerca / verja</option><option value="railing">Barandal / pasamanos</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">Estilo visual
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.visualStyle} onChange={(event) => update("visualStyle", event.target.value)}><option value="minimal">Minimalista</option><option value="standard">Estándar</option></select>
            </label>
            {design.productType !== "railing" && <>
              <label className="space-y-1 text-xs text-muted-foreground">Dibujo redondo
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.roundMotif} onChange={(event) => update("roundMotif", event.target.value)}><option value="none">Ninguno</option><option value="circle">Aros / círculos</option></select>
              </label>
              {design.roundMotif !== "none" && <label className="space-y-1 text-xs text-muted-foreground">Ubicación del dibujo
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.roundMotifPlacement} onChange={(event) => update("roundMotifPlacement", event.target.value)}><option value="panel">Dentro del panel</option><option value="between_pickets">Entre los barrotes</option></select>
              </label>}
            </>}
            {(design.productType === "gate" || design.productType === "door") && <>
              {design.productType === "gate" &&
              <label className="space-y-1 text-xs text-muted-foreground">Hojas
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.gateLeaves} onChange={(event) => update("gateLeaves", event.target.value)}><option value="1">Una hoja</option><option value="2">Dos hojas</option></select>
              </label>}
              <label className="space-y-1 text-xs text-muted-foreground">Perfil superior
                <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.topProfile} onChange={(event) => update("topProfile", event.target.value)}><option value="flat">Recto</option><option value="arched">Arqueado</option></select>
              </label>
              {design.topProfile === "arched" && <label className="space-y-1 text-xs text-muted-foreground">Subida del arco ({design.unit})
                <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" type="number" min="0" max={design.height * 0.45} step={design.unit === "in" ? 0.125 : 1} value={design.archRise} onChange={(event) => update("archRise", event.target.value)} />
              </label>}
            </>}
            {design.productType === "fence" && <label className="space-y-1 text-xs text-muted-foreground">Cantidad de paños
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" type="number" min="1" max="20" step="1" value={design.sections} onChange={(event) => update("sections", event.target.value)} />
            </label>}
            {design.productType === "railing" && <label className="space-y-1 text-xs text-muted-foreground">Subida total de la pendiente ({design.unit}; negativa para bajar)
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" type="number" step={design.unit === "in" ? 0.125 : 1} value={design.railingRise} onChange={(event) => update("railingRise", event.target.value)} />
            </label>}
            {([
              ["name", "Nombre", design.name], ["width", design.productType === "gate" || design.productType === "door" ? "Ancho total" : "Longitud total", design.width],
              ["height", "Alto", design.height], ["frame", "Marco", design.frame],
              ["picket", "Ancho de barrote", design.picket], ["spacing", "Separación máxima centro a centro", design.spacing],
            ] as const).map(([key, label, value]) => (
              <label key={key} className="space-y-1 text-xs text-muted-foreground">{label}
                <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" type={key === "name" ? "text" : "number"} min={key === "name" ? undefined : 0.1} step={key === "name" ? undefined : design.unit === "in" ? 0.125 : 1} value={value} onChange={(event) => update(key, event.target.value)} />
              </label>
            ))}
            <label className="space-y-1 text-xs text-muted-foreground">Unidades
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.unit} onChange={(event) => update("unit", event.target.value)}>
                <option value="in">Pulgadas</option><option value="mm">Milímetros</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={saving}><Save className="mr-2 h-4 w-4" />{saving ? "Guardando…" : "Guardar diseño"}</Button>
            <Button variant="outline" onClick={() => saveFile("porton.dxf", buildDxf(design, geometry), "application/dxf")}><Download className="mr-2 h-4 w-4" />DXF · CAD</Button>
            <Button variant="outline" onClick={() => saveFile("porton-parametrico.scad", buildScad(geometry, design.unit), "text/plain")}><Download className="mr-2 h-4 w-4" />Modelo 3D editable · SCAD</Button>
            <Button variant="outline" onClick={() => saveFile("porton.svg", buildSvg(geometry, design.unit), "image/svg+xml")}><Download className="mr-2 h-4 w-4" />SVG · plano</Button>
            <Button variant="outline" onClick={() => saveFile("lista-corte.csv", `Pieza,Longitud (${design.unit}),Cantidad\n${geometry.pieces.map((piece) => `${piece.part},${piece.length.toFixed(2)},${piece.qty}`).join("\n")}\n`, "text/csv")}><Download className="mr-2 h-4 w-4" />Lista de corte CSV</Button>
            <Button variant="outline" onClick={() => { if (!printPlan(design, geometry)) setError("Permite las ventanas emergentes para imprimir o guardar el plano como PDF."); }}><Download className="mr-2 h-4 w-4" />Imprimir / PDF</Button>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card><CardHeader><CardTitle>Elevación frontal · escala relativa</CardTitle></CardHeader><CardContent><div className="overflow-auto rounded-md border border-border bg-background p-4"><div className="mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: buildSvg(geometry, design.unit) }} /></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Lista de corte</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
          <p>{design.productType === "gate" ? `Portón de ${design.gateLeaves} hoja(s)` : design.productType === "door" ? "Puerta" : design.productType === "fence" ? `Cerca de ${design.sections} paño(s)` : `Barandal inclinado · subida ${formatDimension(design.railingRise, design.unit)}`} · {design.topProfile === "arched" ? "arco superior" : "perfil recto"} · {design.roundMotif === "circle" ? design.roundMotifPlacement === "panel" ? "círculo dentro del panel" : "círculos entre barrotes" : "sin decoración redonda"} · elementos verticales: {geometry.count} · luz estimada: {formatDimension(geometry.gap, design.unit)}</p>
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="py-2">Pieza</th><th>Longitud</th><th>Cant.</th></tr></thead><tbody>{geometry.pieces.map((piece) => <tr className="border-b" key={piece.part}><td className="py-2">{piece.part}</td><td>{formatDimension(piece.length, design.unit)}</td><td>{piece.qty}</td></tr>)}</tbody></table></div>
          <div className="rounded-md border border-border p-3 text-xs">Optimización estimada: {stock.barCount} barras de {formatDimension(stock.stockLength, design.unit)} · desperdicio {formatDimension(stock.waste, design.unit)} · kerf {formatDimension(stock.kerf, design.unit)}{stock.oversized ? ` · ${stock.oversized} cortes exceden el stock` : ""}</div>
          <p className="text-xs text-muted-foreground">El DXF 2D es importable en versiones compatibles de SketchUp y SolidWorks, pero no genera archivos nativos SKP/SLDPRT ni cálculo estructural certificado.</p>
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Diseños guardados</CardTitle></CardHeader><CardContent className="space-y-2">
        {loading ? <p className="text-sm text-muted-foreground">Cargando diseños…</p> : saved.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay diseños guardados.</p> : saved.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 border-b pb-2 text-sm"><button className="text-left hover:underline" onClick={() => setDesign(item)}>{item.name} · {item.width} × {item.height} {item.unit}</button><Button variant="ghost" size="icon" aria-label={`Eliminar ${item.name}`} onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button></div>)}
      </CardContent></Card>
    </div>
  );
}
