import type { OrnamentTechnicalSheet } from "@workspace/api-client-react";

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  }[char as keyof typeof escapeHtml] ?? char));

const number = (value: number | null | undefined) => value == null ? "—" : String(value);

export function printProductionDrawing(product: OrnamentTechnicalSheet, action: "print" | "pdf" = "print") {
  const specs = product;
  const dimensions = specs.dimensions ?? {};
  const units = specs.units ?? "in";
  const width = dimensions.width ?? dimensions.diameter ?? 12;
  const height = dimensions.height ?? dimensions.diameter ?? 12;
  const thickness = dimensions.thickness ?? 0;
  const image = product.imageUrls?.find(Boolean);

  const extraRows = (specs.additionalMeasurements ?? [])
    .filter(row => row.label || row.value)
    .map(row => `<tr><th>${escapeHtml(row.label)}</th><td>${escapeHtml(row.value)} ${escapeHtml(units)}</td></tr>`)
    .join("");

  const popup = window.open("", "_blank");
  if (!popup) {
    alert("Por favor habilita las ventanas emergentes para imprimir o exportar.");
    return;
  }

  const alertScript = action === "pdf"
    ? `alert("Para exportar a PDF, selecciona 'Guardar como PDF' (Save as PDF) en el destino de impresión de tu navegador."); window.print();`
    : `window.print();`;

  popup.document.write(`<!doctype html>
  <html><head>
  <title>${escapeHtml(product.internalCode)} - ${escapeHtml(product.name)}</title>
  <style>
    @page { size: letter landscape; margin: 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #171614; font: 10px Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    h1 { margin: 0; font-size: 20px; letter-spacing: .08em; text-transform: uppercase; }
    h2 { margin: 0 0 7px; padding-bottom: 4px; border-bottom: 1px solid #222; font-size: 10px; letter-spacing: .12em; text-transform: uppercase; }
    .top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #a45c3b; padding-bottom: 8px; margin-bottom: 10px; }
    .meta { text-align: right; font-size: 9px; line-height: 1.55; }
    .sheet { display: grid; grid-template-columns: 1.45fr .8fr; gap: 12px; }
    .drawing { border: 1px solid #aaa; padding: 8px; display: flex; flex-direction: column; }

    .reference-image { height: 120px; text-align: center; margin-bottom: 10px; }
    .reference-image img { max-height: 100%; max-width: 100%; object-fit: contain; border: 1px solid #ddd; padding: 2px; }

    .views { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; flex: 1; }
    .view { border: 1px solid #ccc; padding: 5px; position: relative; }
    .view h3 { margin: 0 0 2px; font-size: 8px; letter-spacing: .1em; text-transform: uppercase; }
    svg { display: block; width: 100%; height: 190px; }

    .outline { fill: #eee; stroke: #111; stroke-width: 2; }
    .center { stroke: #777; stroke-dasharray: 4 3; stroke-width: 1; }
    .dim { stroke: #a45c3b; stroke-width: 1; marker-start: url(#arrow); marker-end: url(#arrow); }
    .dimtext { fill: #a45c3b; font-size: 11px; font-family: Arial; }

    .side { display: grid; gap: 10px; }
    .box { border: 1px solid #aaa; padding: 8px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; }
    .cell { padding: 4px; border-bottom: 1px solid #ddd; }
    .label { font-size: 8px; text-transform: uppercase; color: #777; }
    .value { font-weight: bold; margin-top: 2px; }

    table { width: 100%; border-collapse: collapse; }
    th, td { text-align: left; border-bottom: 1px solid #ddd; padding: 4px; }
    th { width: 42%; font-size: 8px; text-transform: uppercase; color: #777; }

    .notes { white-space: pre-wrap; line-height: 1.4; min-height: 25px; }
    .footer { margin-top: 8px; border-top: 1px solid #aaa; padding-top: 5px; font-size: 8px; color: #666; display: flex; justify-content: space-between; }
    .manual-notice { background-color: #f8f8f8; padding: 4px 6px; border-left: 2px solid #a45c3b; font-size: 8px; font-weight: bold; }
  </style></head><body>
  <div class="top">
    <div>
      <h1>Plano de producción</h1>
      <div>${escapeHtml(product.name)} · ${escapeHtml(specs.pieceType)}</div>
    </div>
    <div class="meta">
      IRON TRANSFORMATION<br>
      CÓDIGO: <strong>${escapeHtml(product.internalCode)}</strong><br>
      UNIDADES: ${escapeHtml(units)} · FECHA: ${new Date(product.updatedAt).toLocaleDateString()}
    </div>
  </div>
  <div class="sheet">
    <section class="drawing">
      <h2>Vistas y cotas</h2>
      <div class="manual-notice mb-2">Cotas manuales / no inferidas por IA. Verificar medidas físicas antes de fabricar.</div>
      ${image ? `<div class="reference-image"><img src="${escapeHtml(image)}" alt="Referencia visual" /></div>` : ''}
      <div class="views">
        <div class="view">
          <h3>Vista frontal</h3>
          <svg viewBox="0 0 360 250" aria-label="Vista frontal">
            <defs><marker id="arrow" markerWidth="7" markerHeight="7" refX="3.5" refY="3.5" orient="auto"><path d="M7 0L0 3.5 7 7" fill="none" stroke="#a45c3b"/></marker></defs>
            <line class="center" x1="180" y1="18" x2="180" y2="225"/><line class="center" x1="40" y1="122" x2="320" y2="122"/>
            ${dimensions.diameter ? `<circle class="outline" cx="180" cy="122" r="78"/><circle cx="180" cy="122" r="61" fill="none" stroke="#111" stroke-width="2"/><text x="188" y="117" class="dimtext">Ø ${escapeHtml(dimensions.diameter)} ${escapeHtml(units)}</text>` : `<rect class="outline" x="92" y="45" width="176" height="154"/><rect x="108" y="61" width="144" height="122" fill="none" stroke="#111" stroke-width="2"/>`}
            <line class="dim" x1="92" y1="215" x2="268" y2="215"/><text class="dimtext" x="145" y="235">${escapeHtml(number(dimensions.width ?? dimensions.diameter))} ${escapeHtml(units)} ANCHO</text>
            <line class="dim" x1="292" y1="45" x2="292" y2="199"/><text class="dimtext" transform="translate(315 160) rotate(-90)">${escapeHtml(number(dimensions.height ?? dimensions.diameter))} ${escapeHtml(units)} ALTO</text>
          </svg>
        </div>
        <div class="view">
          <h3>Sección / perfil</h3>
          <svg viewBox="0 0 360 250" aria-label="Sección lateral">
            <line class="center" x1="35" y1="122" x2="325" y2="122"/><rect class="outline" x="110" y="92" width="${Math.max(12, Math.min(130, thickness * 8 || 28))}" height="60"/><line x1="110" y1="82" x2="110" y2="165" stroke="#111" stroke-width="2"/><line x1="${110 + Math.max(12, Math.min(130, thickness * 8 || 28))}" y1="82" x2="${110 + Math.max(12, Math.min(130, thickness * 8 || 28))}" y2="165" stroke="#111" stroke-width="2"/>
            <line class="dim" x1="110" y1="190" x2="${110 + Math.max(12, Math.min(130, thickness * 8 || 28))}" y2="190"/><text class="dimtext" x="120" y="212">${escapeHtml(number(dimensions.thickness))} ${escapeHtml(units)} GROSOR</text>
            <line class="dim" x1="190" y1="70" x2="310" y2="70"/><text class="dimtext" x="205" y="56">${escapeHtml(number(dimensions.depth))} ${escapeHtml(units)} PROF.</text>
          </svg>
        </div>
      </div>
    </section>

    <aside class="side">
      <div class="box"><h2>Identificación</h2><div class="grid">
        <div class="cell"><div class="label">Material base</div><div class="value">${escapeHtml((specs.materials ?? []).join(", ") || "—")}</div></div>
        <div class="cell"><div class="label">Acabado</div><div class="value">${escapeHtml((specs.finishes ?? []).join(", ") || "—")}</div></div>
        <div class="cell"><div class="label">Peso</div><div class="value">${escapeHtml(number(specs.weight))} lb</div></div>
        <div class="cell"><div class="label">Tolerancias</div><div class="value">${escapeHtml(specs.tolerances || "—")}</div></div>
      </div></div>

       <div class="box"><h2>Componentes y Procesos</h2><table>
        <tr><th>Materiales</th><td>${escapeHtml((specs.materials ?? []).join(", ") || "—")}</td></tr>
        <tr><th>Acabados</th><td>${escapeHtml((specs.finishes ?? []).join(", ") || "—")}</td></tr>
        <tr><th>Procesos</th><td>${escapeHtml((specs.processes ?? []).join(", ") || "—")}</td></tr>
        <tr><th>Herrajes</th><td>${escapeHtml((specs.hardware ?? []).join(", ") || "—")}</td></tr>
        ${extraRows}
       </table></div>

      ${specs.technicalDescription ? `<div class="box"><h2>Descripción técnica</h2><div class="notes">${escapeHtml(specs.technicalDescription)}</div></div>` : ''}
      <div class="box"><h2>Notas de fabricación</h2><div class="notes">${escapeHtml(specs.fabricationNotes || "—")}</div></div>
      <div class="box"><h2>Notas de instalación</h2><div class="notes">${escapeHtml(specs.installationNotes || "—")}</div></div>
      ${specs.internalNotes ? `<div class="box"><h2>Notas internas</h2><div class="notes">${escapeHtml(specs.internalNotes)}</div></div>` : ''}
    </aside>
  </div>
  <div class="footer">
    <span>Cotas sin escala. Este plano se genera con los datos guardados en la ficha del adorno.</span>
    <span>Generado desde Admin Operations Center</span>
  </div>
  <script>window.onload=()=>setTimeout(() => { ${alertScript} }, 500);</script></body></html>`);
  popup.document.close();
}
