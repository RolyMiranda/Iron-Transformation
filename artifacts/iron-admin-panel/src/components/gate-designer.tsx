import { useMemo, useState } from "react";
import { Download, Save, Trash2 } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@workspace/iron-transformation-design-system/components/ui/card";

type Design = {
  id: string;
  name: string;
  width: number;
  height: number;
  frame: number;
  picket: number;
  spacing: number;
  unit: "in" | "mm";
};
const STORE_KEY = "iron-gate-designer-v1";
const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const fmt = (n: number, unit: Design["unit"]) => `${n.toFixed(2)} ${unit}`;
const saveFile = (filename: string, content: string, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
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
  const pad = Math.max(g.width, g.height) * 0.15;
  const w = g.width + pad * 2;
  const h = g.height + pad * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${w} ${h}" role="img" aria-label="Gate elevation"><rect x="0" y="0" width="${g.width}" height="${g.height}" fill="#e8e5de" stroke="#292722" stroke-width="${g.frame * 0.12}"/>${g.bars.map((b) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" fill="#34352f"/>`).join("")}<text x="0" y="${g.height + pad * 0.55}" font-size="${pad * 0.19}" fill="#444">W ${fmt(g.width, unit)}  ·  H ${fmt(g.height, unit)}  ·  ${g.count} pickets</text></svg>`;
}

export default function GateDesigner() {
  const [design, setDesign] = useState<Design>({ id: "", name: "Nuevo diseño", width: 144, height: 60, frame: 2, picket: 0.75, spacing: 4.75, unit: "in" });
  const [saved, setSaved] = useState<Design[]>(() => {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) ?? "[]") as Design[]; } catch { return []; }
  });
  const geometry = useMemo(() => buildGeometry(design), [design]);
  const update = (key: keyof Design, value: string) => setDesign((d) => {
    if (key === "unit" && value !== d.unit) {
      const factor = d.unit === "in" ? 25.4 : 1 / 25.4;
      return { ...d, unit: value as Design["unit"], width: d.width * factor, height: d.height * factor, frame: d.frame * factor, picket: d.picket * factor, spacing: d.spacing * factor };
    }
    return { ...d, [key]: key === "name" ? value : Number(value) };
  });
  const save = () => {
    const next = [{ ...design, id: design.id || crypto.randomUUID() }, ...saved.filter((d) => d.id !== design.id)].slice(0, 30);
    setSaved(next); setDesign(next[0]); localStorage.setItem(STORE_KEY, JSON.stringify(next));
  };
  const load = (item: Design) => setDesign(item);
  const remove = (id: string) => {
    const next = saved.filter((item) => item.id !== id);
    setSaved(next); localStorage.setItem(STORE_KEY, JSON.stringify(next));
  };

  return (
    <div className="space-y-5" data-testid="gate-designer">
      <Card>
        <CardHeader><CardTitle>Diseñador paramétrico de portones</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">MVP de elevación 2D. Ajusta medidas y perfiles; la vista, el conteo de barrotes y la lista de corte se recalculan al instante. No sustituye una revisión estructural ni normativa.</p>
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
            <Button onClick={save}><Save className="mr-2 h-4 w-4" />Guardar diseño</Button>
            <Button variant="outline" onClick={() => saveFile("porton.dxf", buildDxf(design, geometry), "application/dxf")}><Download className="mr-2 h-4 w-4" />DXF · CAD</Button>
            <Button variant="outline" onClick={() => saveFile("porton.svg", buildSvg(geometry, design.unit), "image/svg+xml")}><Download className="mr-2 h-4 w-4" />SVG · plano</Button>
            <Button variant="outline" onClick={() => saveFile("lista-corte.csv", `Pieza,Longitud (${design.unit}),Cantidad\n${geometry.pieces.map((p) => `${p.part},${p.length.toFixed(2)},${p.qty}`).join("\n")}\n`, "text/csv")}><Download className="mr-2 h-4 w-4" />Lista de corte CSV</Button>
          </div>
        </CardContent>
      </Card>
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Card><CardHeader><CardTitle>Elevación frontal · escala relativa</CardTitle></CardHeader><CardContent><div className="overflow-auto rounded-md border border-border bg-background p-4"><div className="mx-auto max-w-3xl" dangerouslySetInnerHTML={{ __html: buildSvg(geometry, design.unit) }} /></div></CardContent></Card>
        <Card><CardHeader><CardTitle>Lista de corte</CardTitle></CardHeader><CardContent className="space-y-3 text-sm"><p>Barrotes: {geometry.count} · luz libre: {fmt(geometry.gap, design.unit)}</p><div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr className="border-b"><th className="py-2">Pieza</th><th>Longitud</th><th>Cant.</th></tr></thead><tbody>{geometry.pieces.map((p) => <tr className="border-b" key={p.part}><td className="py-2">{p.part}</td><td>{fmt(p.length, design.unit)}</td><td>{p.qty}</td></tr>)}</tbody></table></div><p className="text-xs text-muted-foreground">DXF 2D a escala real (unidades declaradas en el archivo); importable en SketchUp y SolidWorks. No genera archivos nativos SKP/SLDPRT ni cálculo estructural certificado.</p></CardContent></Card>
      </div>
      {saved.length > 0 && <Card><CardHeader><CardTitle>Diseños guardados en este navegador</CardTitle></CardHeader><CardContent className="space-y-2">{saved.map((item) => <div key={item.id} className="flex items-center justify-between gap-3 border-b pb-2 text-sm"><button className="text-left hover:underline" onClick={() => load(item)}>{item.name} · {item.width} × {item.height} {item.unit}</button><Button variant="ghost" size="icon" aria-label={`Eliminar ${item.name}`} onClick={() => remove(item.id)}><Trash2 className="h-4 w-4" /></Button></div>)}</CardContent></Card>}
    </div>
  );
}
