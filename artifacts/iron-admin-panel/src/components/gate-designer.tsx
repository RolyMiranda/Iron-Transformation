import { useEffect, useMemo, useState } from "react";
import { Download, Save, Trash2 } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";
import { adminApiUrl } from "@/lib/admin-api";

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
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const fmt = (n: number, unit: Design["unit"]) => {
  if (unit === "mm") return `${Math.round(n)} mm`;
  const sixteenths = Math.round(n * 16);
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
const printPlan = (design: Design, geometry: ReturnType<typeof buildGeometry>) => {
  const printWindow = window.open("", "_blank");
  if (!printWindow) return false;
  printWindow.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(design.name)}</title><style>body{font:14px Arial,sans-serif;margin:24px;color:#222}h1{font-size:20px}svg{width:100%;max-height:65vh}table{border-collapse:collapse;width:100%;margin-top:20px}th,td{border:1px solid #aaa;padding:7px;text-align:left}@media print{body{margin:12mm}}</style></head><body><h1>${escapeHtml(design.name)}</h1><p>${fmt(geometry.width, design.unit)} × ${fmt(geometry.height, design.unit)} · ${geometry.count} pickets</p>${buildSvg(geometry, design.unit)}<table><thead><tr><th>Part</th><th>Length</th><th>Qty</th></tr></thead><tbody>${geometry.pieces.map((piece) => `<tr><td>${escapeHtml(piece.part)}</td><td>${fmt(piece.length, design.unit)}</td><td>${piece.qty}</td></tr>`).join("")}</tbody></table></body></html>`);
  printWindow.document.close();
  printWindow.onload = () => printWindow.print();
  return true;
};

function buildGeometry(d: Design) {
  const width = clamp(d.width, d.unit === "mm" ? 600 : 24, d.unit === "mm" ? 30000 : 1000);
  const height = clamp(d.height, d.unit === "mm" ? 600 : 24, d.unit === "mm" ? 10000 : 240);
  const frame = clamp(d.frame, 0.5, Math.min(width / 4, height / 4));
  const picket = clamp(d.picket, 0.25, 4);
  const inner = Math.max(0, width - 2 * frame);
  const count = Math.max(0, Math.ceil((inner + picket) / Math.max(d.spacing, picket + 0.1)) - 1);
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
    ...Array.from({ length: count }, (_, i) => ({
      x: frame + gap + i * (picket + gap), y: frame, w: picket, h: Math.max(0, height - 2 * frame),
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
  return { stockLength, kerf, barCount: bars.length, waste: bars.reduce((sum, used) => sum + stockLength - used, 0), oversized };
}

function buildDxf(d: Design, g: ReturnType<typeof buildGeometry>) {
  const scale = d.unit === "mm" ? 1 : 25.4;
  const entities = g.bars.map(({ x, y, w, h }) => {
    const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
    return `0\nLWPOLYLINE\n8\nGATE\n90\n5\n70\n1\n${pts.map(([px, py]) => `10\n${(px * scale).toFixed(4)}\n20\n${(py * scale).toFixed(4)}\n`).join("")}`;
  }).join("");
  const units = d.unit === "mm" ? 4 : 1;
  return `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n${units}\n0\nENDSEC\n0\nSECTION\n2\nENTITIES\n${entities}0\nENDSEC\n0\nEOF\n`;
}

function buildSvg(g: ReturnType<typeof buildGeometry>, unit: Design["unit"]) {
  const pad = Math.max(g.width, g.height) * 0.2;
  const w = g.width + pad * 2;
  const h = g.height + pad * 2;
  const textSize = Math.max(pad * 0.12, unit === "in" ? 1.4 : 6);
  const stroke = Math.max(g.width * 0.002, 0.18);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${w} ${h}" role="img" aria-label="Gate elevation with automatic dimensions"><defs><marker id="dim-arrow" markerWidth="6" markerHeight="6" refX="3" refY="3" orient="auto-start-reverse"><path d="M6 0 0 3 6 6" fill="none" stroke="#615d54" stroke-width="1"/></marker></defs><rect x="0" y="0" width="${g.width}" height="${g.height}" fill="#e8e5de" stroke="#292722" stroke-width="${g.frame * 0.12}"/>${g.bars.map((b) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#34352f"/>`).join("")}<g fill="none" stroke="#615d54" stroke-width="${stroke}" vector-effect="non-scaling-stroke"><line x1="0" y1="${g.height + pad * 0.12}" x2="${g.width}" y2="${g.height + pad * 0.12}" marker-start="url(#dim-arrow)" marker-end="url(#dim-arrow)"/><line x1="${-pad * 0.12}" y1="0" x2="${-pad * 0.12}" y2="${g.height}" marker-start="url(#dim-arrow)" marker-end="url(#dim-arrow)"/><line x1="0" y1="${g.height}" x2="0" y2="${g.height + pad * 0.2}"/><line x1="${g.width}" y1="${g.height}" x2="${g.width}" y2="${g.height + pad * 0.2}"/></g><g fill="#444" font-family="sans-serif" font-size="${textSize}"><text x="${g.width / 2}" y="${g.height + pad * 0.1}" text-anchor="middle">${fmt(g.width, unit)}</text><text x="${-pad * 0.16}" y="${g.height / 2}" text-anchor="middle" transform="rotate(-90 ${-pad * 0.16} ${g.height / 2})">${fmt(g.height, unit)}</text></g></svg>`;
}

export default function GateDesigner({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [design, setDesign] = useState<Design>({ id: "", version: 1, name: "Nuevo diseño", width: 144, height: 60, frame: 2, picket: 0.75, spacing: 4.75, unit: "in" });
  const [saved, setSaved] = useState<Design[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let mounted = true;
    fetch(adminApiUrl("/admin/gate-designer/designs"), { credentials: "include", cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) { onSessionExpired(); return null; }
        if (!response.ok) throw new Error(response.status === 403 ? "Solo el administrador general puede abrir el diseñador." : "No se pudieron cargar los diseños.");
        return response.json() as Promise<{ designs: Design[] }>;
      })
      .then((payload) => { if (mounted && payload) setSaved(payload.designs); })
      .catch((reason) => { if (mounted) setError(reason instanceof Error ? reason.message : "No se pudieron cargar los diseños."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [onSessionExpired]);
  const geometry = useMemo(() => buildGeometry(design), [design]);
  const stock = useMemo(() => optimizeStock(geometry.pieces, design.unit), [geometry.pieces, design.unit]);
  const update = (key: keyof Design, value: string) => setDesign((d) => {
    if (key === "unit" && value !== d.unit) {
      const factor = d.unit === "in" ? 25.4 : 1 / 25.4;
      return { ...d, unit: value as Design["unit"], width: d.width * factor, height: d.height * factor, frame: d.frame * factor, picket: d.picket * factor, spacing: d.spacing * factor };
    }
    return { ...d, [key]: key === "name" ? value : Number(value) };
  });
  const save = async () => {
    setSaving(true); setError("");
    const { id, ...model } = design;
    const isExisting = /^\d+$/.test(id);
    try {
      const response = await fetch(adminApiUrl(isExisting ? `/admin/gate-designer/designs/${id}` : "/admin/gate-designer/designs"), {
        method: isExisting ? "PUT" : "POST", credentials: "include",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model }),
      });
      if (response.status === 401) { onSessionExpired(); return; }
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error ?? "No se pudo guardar el diseño.");
      const payload = await response.json() as { design: Design };
      setDesign(payload.design);
      setSaved((current) => [payload.design, ...current.filter((item) => item.id !== payload.design.id)]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo guardar el diseño."); }
    finally { setSaving(false); }
  };
  const load = (item: Design) => setDesign(item);
  const remove = async (id: string) => {
    setError("");
    try {
      const response = await fetch(adminApiUrl(`/admin/gate-designer/designs/${id}`), { method: "DELETE", credentials: "include" });
      if (response.status === 401) { onSessionExpired(); return; }
      if (!response.ok) throw new Error("No se pudo eliminar el diseño guardado.");
      setSaved((current) => current.filter((item) => item.id !== id));
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo eliminar el diseño."); }
  };

  return (
    <div className="space-y-5" data-testid="gate-designer">
      <Card>
        <CardHeader><CardTitle>Diseñador paramétrico de portones</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">MVP de elevación 2D. Ajusta medidas y perfiles; la vista, el conteo de barrotes y la lista de corte se recalculan al instante. No sustituye una revisión estructural ni normativa.</p>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {([
              ["name", "Nombre", design.name], ["width", "Ancho de apertura", design.width],
              ["height", "Alto", design.height], ["frame", "Marco", design.frame],
              ["picket", "Ancho de barrote", design.picket], ["spacing", "Separación máxima centro a centro", design.spacing],
            ] as const).map(([key, label, value]) => (
              <label key={key} className="space-y-1 text-xs text-muted-foreground">{label}
              <input className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" type={key === "name" ? "text" : "number"} min={key === "name" ? undefined : 0.1} step={key === "name" ? undefined : design.unit === "in" ? 0.125 : 1} value={value} onChange={(e) => update(key, e.target.value)} />
              </label>
            ))}
            <label className="space-y-1 text-xs text-muted-foreground">Unidades
              <select className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={design.unit} onChange={(e) => update("unit", e.target.value)}>
                <option value="in">Pulgadas</option><option value="mm">Milímetros</option>
              </select>
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void save()} disabled={saving}><Save className="mr-2 h-4 w-4" />{saving ? "Guardando…" : "Guardar diseño"}</Button>
            <Button variant="outline" onClick={() => saveFile("porton.dxf", buildDxf(design, geometry), "application/dxf")}><Download className="mr-2 h-4 w-4" />DXF · CAD</Button>
            <Button variant="outline" onClick={() => saveFile("porton.svg", buildSvg(geometry, design.unit), "image/svg+xml")}><Download className="mr-2 h-4 w-4" />SVG · plano</Button>
            <Button variant="outline" onClick={() => saveFile("lista-corte.csv", `Pieza,Longitud (${design.unit}),Cantidad\n${geometry.pieces.map((p) => `${p.part},${p.length.toFixed(2)},${p.qty}`).join("\n")}\n`, "text/csv")}><Download className="mr-2 h-4 w-4" />Lista de corte CSV</Button>
            <Button variant="outline" onClick={() => { if (!printPlan(design, geometry)) setError("Permite las ventanas emergentes para imprimir o guardar el plano como PDF."); }}><Download className="mr-2 h-4 w-4" />Imprimir / PDF</Button>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card><CardHeader><CardTitle>Elevación frontal · escala relativa</CardTitle></CardHeader><CardContent><div className="overflow-auto rounded-md border border-border bg-background p-4"><div className="mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: buildSvg(geometry, design.unit) }} /></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Lista de corte</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><p>Barrotes: {geometry.count} · luz libre: {fmt(geometry.gap, design.unit)}</p><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="py-2">Pieza</th><th>Longitud</th><th>Cant.</th></tr></thead><tbody>{geometry.pieces.map((p) => <tr className="border-b" key={p.part}><td className="py-2">{p.part}</td><td>{fmt(p.length, design.unit)}</td><td>{p.qty}</td></tr>)}</tbody></table></div><div className="rounded-md border border-border p-3 text-xs">Optimización estimada: {stock.barCount} barras de {fmt(stock.stockLength, design.unit)} · desperdicio {fmt(stock.waste, design.unit)} · kerf {fmt(stock.kerf, design.unit)}{stock.oversized ? ` · ${stock.oversized} cortes exceden el stock` : ""}</div><p className="text-xs text-muted-foreground">DXF 2D a escala real (unidades declaradas en el archivo); importable en versiones compatibles de SketchUp y SolidWorks. No genera archivos nativos SKP/SLDPRT ni cálculo estructural certificado.</p></CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Diseños guardados en la cuenta</CardTitle></CardHeader><CardContent className="space-y-2">{loading ? <p className="text-sm text-muted-foreground">Cargando diseños…</p> : saved.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay diseños guardados.</p> : saved.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 border-b pb-2 text-sm"><button className="text-left hover:underline" onClick={() => load(item)}>{item.name} · {item.width} × {item.height} {item.unit}</button><Button variant="ghost" size="icon" aria-label={`Eliminar ${item.name}`} onClick={() => void remove(item.id)}><Trash2 className="h-4 w-4" /></Button></div>)}</CardContent></Card>
    </div>
  );
}
