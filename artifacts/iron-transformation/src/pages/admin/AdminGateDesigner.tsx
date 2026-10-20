import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Download, Save, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";

type Design = {
  id: string;
  version: 1;
  name: string;
  width: number;
  height: number;
  frame: number;
  picket: number;
  spacing: number;
  unit: "in" | "mm";
};

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const apiUrl = (path: string) => `${BASE}/api${path}`;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const formatDimension = (value: number, unit: Design["unit"]) => {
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

function buildGeometry(design: Design) {
  const width = clamp(design.width, design.unit === "mm" ? 600 : 24, design.unit === "mm" ? 30000 : 1000);
  const height = clamp(design.height, design.unit === "mm" ? 600 : 24, design.unit === "mm" ? 10000 : 240);
  const frame = clamp(design.frame, 0.5, Math.min(width / 4, height / 4));
  const picket = clamp(design.picket, 0.25, 4);
  const inner = Math.max(0, width - 2 * frame);
  const count = Math.max(0, Math.ceil((inner + picket) / Math.max(design.spacing, picket + 0.1)) - 1);
  const gap = count ? (inner - count * picket) / (count + 1) : inner;
  const pieces = [
    { part: "Side frame", length: height, qty: 2 },
    { part: "Top/bottom frame", length: inner, qty: 2 },
    ...(count ? [{ part: "Vertical pickets", length: Math.max(0, height - 2 * frame), qty: count }] : []),
  ];
  const bars = [
    { x: 0, y: 0, w: frame, h: height },
    { x: width - frame, y: 0, w: frame, h: height },
    { x: frame, y: 0, w: inner, h: frame },
    { x: frame, y: height - frame, w: inner, h: frame },
    ...Array.from({ length: count }, (_, index) => ({
      x: frame + gap + index * (picket + gap), y: frame, w: picket, h: Math.max(0, height - 2 * frame),
    })),
  ];
  return { width, height, frame, picket, count, gap, pieces, bars };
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
  const stroke = Math.max(geometry.width * 0.002, 0.18);
  const viewBox = `${-padding} ${-padding} ${geometry.width + 2 * padding} ${geometry.height + 2 * padding}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Elevación de portón con cotas"><defs><marker id="dim-arrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M6 0 0 3 6 6" fill="none" stroke="#615d54"/></marker></defs><rect x="0" y="0" width="${geometry.width}" height="${geometry.height}" fill="#e8e5de" stroke="#292722" stroke-width="${geometry.frame * 0.12}"/>${geometry.bars.map((bar) => `<rect x="${bar.x}" y="${bar.y}" width="${bar.w}" height="${bar.h}" fill="#34352f"/>`).join("")}<g fill="none" stroke="#615d54" stroke-width="${stroke}" vector-effect="non-scaling-stroke"><line x1="0" y1="${geometry.height + padding * 0.12}" x2="${geometry.width}" y2="${geometry.height + padding * 0.12}" marker-start="url(#dim-arrow)" marker-end="url(#dim-arrow)"/><line x1="${-padding * 0.12}" y1="0" x2="${-padding * 0.12}" y2="${geometry.height}" marker-start="url(#dim-arrow)" marker-end="url(#dim-arrow)"/><line x1="0" y1="${geometry.height}" x2="0" y2="${geometry.height + padding * 0.2}"/><line x1="${geometry.width}" y1="${geometry.height}" x2="${geometry.width}" y2="${geometry.height + padding * 0.2}"/></g><g fill="#444" font-family="sans-serif" font-size="${textSize}"><text x="${geometry.width / 2}" y="${geometry.height + padding * 0.1}" text-anchor="middle">${formatDimension(geometry.width, unit)}</text><text x="${-padding * 0.16}" y="${geometry.height / 2}" text-anchor="middle" transform="rotate(-90 ${-padding * 0.16} ${geometry.height / 2})">${formatDimension(geometry.height, unit)}</text></g></svg>`;
}

function buildDxf(design: Design, geometry: ReturnType<typeof buildGeometry>) {
  const scale = design.unit === "mm" ? 1 : 25.4;
  const entities = geometry.bars.map(({ x, y, w, h }) => {
    const points = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
    return `0\nLWPOLYLINE\n8\nGATE\n90\n5\n70\n1\n${points.map(([px, py]) => `10\n${(px * scale).toFixed(4)}\n20\n${(py * scale).toFixed(4)}\n`).join("")}`;
  }).join("");
  return `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n${design.unit === "mm" ? 4 : 1}\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities}0\nENDSEC\n0\nEOF\n`;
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
  const [design, setDesign] = useState<Design>({ id: "", version: 1, name: "Nuevo diseño", width: 144, height: 60, frame: 2, picket: 0.75, spacing: 4.75, unit: "in" });
  const [saved, setSaved] = useState<Design[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [proposal, setProposal] = useState<{ proposedModel: Omit<Design, "id">; summary: string } | null>(null);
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
    return () => { mounted = false; };
  }, [handleSessionExpired]);

  const update = (key: keyof Design, value: string) => setDesign((current) => {
    if (key === "unit" && value !== current.unit) {
      const factor = current.unit === "in" ? 25.4 : 1 / 25.4;
      return { ...current, unit: value as Design["unit"], width: current.width * factor, height: current.height * factor, frame: current.frame * factor, picket: current.picket * factor, spacing: current.spacing * factor };
    }
    return { ...current, [key]: key === "name" ? value : Number(value) };
  });

  const proposeWithAi = async () => {
    if (aiPrompt.trim().length < 2) {
      setError("Describe qué portón quieres crear o qué cambio quieres hacer.");
      return;
    }
    setAiBusy(true); setError(""); setProposal(null);
    try {
      const { id: _id, ...currentModel } = design;
      const response = await fetch(apiUrl("/admin/gate-designer/assist"), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt.trim(), currentModel }),
      });
      if (response.status === 401) { handleSessionExpired(); return; }
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error ?? "No se pudo generar la propuesta con IA.");
      setProposal(payload as { proposedModel: Omit<Design, "id">; summary: string });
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
        <CardHeader><CardTitle>Diseñador paramétrico de portones</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">Describe el diseño o el cambio. La IA propone un modelo; revisa y aprueba la propuesta antes de que cambie el plano. No sustituye una revisión estructural ni normativa.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <section className="space-y-3 rounded-md border border-border p-4" aria-label="Diseño asistido por IA">
            <label className="text-sm font-medium" htmlFor="gate-designer-ai-prompt">Diseñar o modificar con IA</label>
            <Textarea id="gate-designer-ai-prompt" value={aiPrompt} onChange={(event) => setAiPrompt(event.target.value)} maxLength={1200} placeholder="Ej.: Portón de 14 pies de ancho por 5 de alto, marco de 2 pulgadas y barrotes separados máximo 4.75 pulgadas." />
            <Button onClick={() => void proposeWithAi()} disabled={aiBusy}><Sparkles className="mr-2 h-4 w-4" />{aiBusy ? "Preparando propuesta…" : "Generar propuesta con IA"}</Button>
            {proposal && <div className="space-y-3 rounded-md bg-secondary p-3" role="status">
              <p className="text-sm">{proposal.summary}</p>
              <p className="text-xs text-muted-foreground">El modelo actual no cambia hasta que apruebes esta propuesta.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => { setDesign({ ...proposal.proposedModel, id: design.id }); setProposal(null); }}>Aplicar propuesta al plano</Button>
                <Button variant="outline" onClick={() => setProposal(null)}>Descartar</Button>
              </div>
            </div>}
          </section>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ["name", "Nombre", design.name], ["width", "Ancho de apertura", design.width],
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
            <Button variant="outline" onClick={() => saveFile("porton.svg", buildSvg(geometry, design.unit), "image/svg+xml")}><Download className="mr-2 h-4 w-4" />SVG · plano</Button>
            <Button variant="outline" onClick={() => saveFile("lista-corte.csv", `Pieza,Longitud (${design.unit}),Cantidad\n${geometry.pieces.map((piece) => `${piece.part},${piece.length.toFixed(2)},${piece.qty}`).join("\n")}\n`, "text/csv")}><Download className="mr-2 h-4 w-4" />Lista de corte CSV</Button>
            <Button variant="outline" onClick={() => { if (!printPlan(design, geometry)) setError("Permite las ventanas emergentes para imprimir o guardar el plano como PDF."); }}><Download className="mr-2 h-4 w-4" />Imprimir / PDF</Button>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card><CardHeader><CardTitle>Elevación frontal · escala relativa</CardTitle></CardHeader><CardContent><div className="overflow-auto rounded-md border border-border bg-background p-4"><div className="mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: buildSvg(geometry, design.unit) }} /></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Lista de corte</CardTitle></CardHeader><CardContent className="space-y-3 text-sm">
          <p>Barrotes: {geometry.count} · luz libre: {formatDimension(geometry.gap, design.unit)}</p>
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
