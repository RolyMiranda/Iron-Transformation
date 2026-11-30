import type { OrnamentTechnicalSheet } from "@workspace/api-client-react";

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;",
  }[char as keyof typeof escapeHtml] ?? char));

const formatNum = (value: number | null | undefined) => value == null ? "—" : String(value);

export function printProductionDrawing(product: OrnamentTechnicalSheet, action: "print" | "pdf" = "print") {
  const specs = product;
  const dimensions = specs.dimensions ?? {};
  const units = specs.units ?? "in";

  const rawImage = product.imageUrls?.find(Boolean);
  const image = rawImage && rawImage.startsWith('/') ? window.location.origin + rawImage : rawImage;

  const extraRows = (specs.additionalMeasurements ?? [])
    .filter(row => row.label || row.value)
    .map(row => `<div class="info-row"><span class="info-label">${escapeHtml(row.label)}</span><span class="info-value">${escapeHtml(row.value)} ${escapeHtml(units)}</span></div>`)
    .join("");

  const popup = window.open("", "_blank");
  if (!popup) {
    alert("Por favor habilita las ventanas emergentes para imprimir o exportar.");
    return;
  }

  const documentTitle = `${escapeHtml(product.internalCode || 'Ficha')} - ${escapeHtml(product.name)}`.replace(/\s+/g, '_');

  const alertScript = action === "pdf"
    ? `setTimeout(() => { alert("Para exportar a PDF, selecciona 'Guardar como PDF' en el cuadro de diálogo de impresión de tu navegador."); window.print(); }, 800);`
    : `setTimeout(() => { window.print(); }, 800);`;

  popup.document.write(`<!doctype html>
  <html><head>
  <meta charset="utf-8">
  <title>${documentTitle}</title>
  <style>
    @page { size: letter landscape; margin: 8mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #000; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; font-size: 9px; -webkit-print-color-adjust: exact; print-color-adjust: exact; line-height: 1.3; }

    .sheet-container { display: flex; flex-direction: column; min-height: calc(100vh - 16mm); border: 2px solid #000; }

    .header-bar { border-bottom: 2px solid #000; padding: 6px 12px; display: flex; justify-content: space-between; align-items: center; background: #f4f4f4; page-break-inside: avoid; break-inside: avoid; }
    .header-title { font-size: 14px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.1em; }
    .header-meta { font-size: 10px; font-family: monospace; }

    .main-body { display: flex; flex: 1; min-height: 0; flex-wrap: wrap; }

    .visual-pane { flex: 1.5; min-width: 400px; border-right: 2px solid #000; display: flex; flex-direction: column; padding: 12px; position: relative; }
    .specs-pane { flex: 1; min-width: 300px; display: flex; flex-direction: column; }

    .section-title { font-size: 10px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #000; padding-bottom: 3px; margin-bottom: 8px; margin-top: 0; }

    .manual-notice { display: inline-block; background-color: #000; color: #fff; padding: 3px 6px; font-size: 8px; font-weight: bold; text-transform: uppercase; margin-bottom: 12px; }

    .reference-image { flex: 1; min-height: 150px; display: flex; align-items: center; justify-content: center; margin-bottom: 16px; border: 1px dashed #ccc; padding: 4px; page-break-inside: avoid; break-inside: avoid; }
    .reference-image img { max-width: 100%; max-height: 100%; object-fit: contain; }

    .blueprint-svgs { display: flex; gap: 16px; height: 180px; page-break-inside: avoid; break-inside: avoid; }
    .svg-container { flex: 1; border: 1px solid #eee; position: relative; padding: 8px; page-break-inside: avoid; break-inside: avoid; }
    .svg-title { position: absolute; top: 4px; left: 6px; font-size: 7px; color: #555; text-transform: uppercase; }
    svg { width: 100%; height: 100%; display: block; }

    .outline { fill: #f9f9f9; stroke: #000; stroke-width: 1.5; }
    .photo-outline { filter: grayscale(1) contrast(1.3); opacity: 0.82; }
    .ai-outline { fill: none; stroke: #000; stroke-width: 1; stroke-dasharray: 2 1; opacity: 0.55; }
    .center-line { stroke: #999; stroke-dasharray: 6 4; stroke-width: 0.75; }
    .dim-line { stroke: #333; stroke-width: 0.75; marker-start: url(#arrow); marker-end: url(#arrow); }
    .dim-text { fill: #000; font-size: 8px; font-family: monospace; font-weight: bold; }

    .specs-content { flex: 1; padding: 12px; display: flex; flex-direction: column; gap: 12px; }

    .spec-group { display: flex; flex-direction: column; gap: 4px; page-break-inside: avoid; break-inside: avoid; }
    .info-row { display: flex; border-bottom: 1px solid #eee; padding-bottom: 3px; align-items: baseline; }
    .info-label { width: 40%; font-size: 7px; text-transform: uppercase; color: #666; font-weight: bold; }
    .info-value { width: 60%; font-size: 9px; font-weight: 500; }

    .notes-box { border: 1px solid #ccc; background: #fafafa; padding: 6px; font-size: 8px; white-space: pre-wrap; min-height: 40px; margin-top: 4px; }

    .title-block { border-top: 2px solid #000; display: grid; grid-template-columns: 2fr 2fr 1fr 1fr; background: #fff; page-break-inside: avoid; break-inside: avoid; }
    .tb-cell { border-right: 1px solid #000; padding: 6px 8px; }
    .tb-cell:last-child { border-right: none; }
    .tb-label { font-size: 7px; text-transform: uppercase; color: #555; margin-bottom: 2px; }
    .tb-value { font-size: 11px; font-weight: bold; }
    @media print {
      body { margin: 0; }
      .sheet-container { border: 2px solid #000; margin-bottom: 0; }
    }
  </style></head><body>
  <div class="sheet-container">
    <div class="header-bar">
      <div class="header-title">Planilla de Fabricación - Iron Transformation</div>
      <div class="header-meta">FECHA: ${new Date().toLocaleDateString()} | REF: ${escapeHtml(product.internalCode || 'N/A')}</div>
    </div>

    <div class="main-body">
      <div class="visual-pane">
        <h2 class="section-title">Esquema y Referencia Visual</h2>
        <div class="manual-notice">Cotas Manuales Verificadas</div>

        ${image ? `<div class="reference-image"><img src="${escapeHtml(image)}" alt="Referencia visual" /></div>` : '<div class="reference-image" style="background:#f9f9f9; color:#aaa; font-style:italic;">Sin imagen de referencia</div>'}

        <div class="blueprint-svgs">
          <div class="svg-container">
            <div class="svg-title">Vista Frontal · Forma tomada de la fotografía · Cotas manuales</div>
            <svg viewBox="0 0 200 150">
              <defs><marker id="arrow" markerWidth="5" markerHeight="5" refX="2.5" refY="2.5" orient="auto"><path d="M0 0 L5 2.5 L0 5" fill="none" stroke="#333" stroke-width="1"/></marker></defs>
              <line class="center-line" x1="100" y1="10" x2="100" y2="140"/>
              <line class="center-line" x1="10" y1="75" x2="190" y2="75"/>
              ${image
                ? `<image href="${escapeHtml(image)}" x="50" y="25" width="100" height="100" preserveAspectRatio="xMidYMid meet" class="photo-outline"/>`
                : specs.outlineSvgPath
                  ? `<svg x="50" y="25" width="100" height="100" viewBox="0 0 100 100"><path d="${escapeHtml(specs.outlineSvgPath)}" class="outline" vector-effect="non-scaling-stroke"/></svg>`
                  : `<text x="100" y="70" text-anchor="middle" font-size="7px" fill="#777">SIN IMAGEN DE REFERENCIA</text>`}
              ${image && specs.outlineSvgPath
                ? `<svg x="50" y="25" width="100" height="100" viewBox="0 0 100 100"><path d="${escapeHtml(specs.outlineSvgPath)}" class="ai-outline" vector-effect="non-scaling-stroke"/></svg>`
                : ""}
              ${dimensions.diameter ? `<text x="105" y="60" class="dim-text">Ø ${formatNum(dimensions.diameter)} ${escapeHtml(units)}</text>` : ''}
              <line class="dim-line" x1="50" y1="135" x2="150" y2="135"/><text class="dim-text" x="85" y="145">${formatNum(dimensions.width ?? dimensions.diameter)} ${escapeHtml(units)} ANCHO</text>
              <line class="dim-line" x1="165" y1="25" x2="165" y2="125"/><text class="dim-text" transform="translate(175 90) rotate(-90)">${formatNum(dimensions.height ?? dimensions.diameter)} ${escapeHtml(units)} ALTO</text>
            </svg>
          </div>
          <div class="svg-container">
            <div class="svg-title">Perfil / Sección</div>
            <svg viewBox="0 0 200 150">
              <line class="center-line" x1="10" y1="75" x2="190" y2="75"/>
              <rect class="outline" x="80" y="30" width="${Math.max(10, Math.min(80, (dimensions.thickness ?? 0) * 10 || 20))}" height="90"/>
              <line class="dim-line" x1="80" y1="135" x2="${80 + Math.max(10, Math.min(80, (dimensions.thickness ?? 0) * 10 || 20))}" y2="135"/>
              <text class="dim-text" x="75" y="145">${formatNum(dimensions.thickness)} ${escapeHtml(units)} GROSOR</text>
              <line class="dim-line" x1="100" y1="20" x2="170" y2="20"/><text class="dim-text" x="110" y="15">${formatNum(dimensions.depth)} ${escapeHtml(units)} PROF.</text>
            </svg>
          </div>
        </div>
      </div>

      <div class="specs-pane">
        <div class="specs-content">
          <div class="spec-group">
            <h2 class="section-title">Especificaciones Físicas</h2>
            <div class="info-row"><span class="info-label">Material Base</span><span class="info-value">${escapeHtml((specs.materials ?? []).join(", ") || "—")}</span></div>
            <div class="info-row"><span class="info-label">Acabado</span><span class="info-value">${escapeHtml((specs.finishes ?? []).join(", ") || "—")}</span></div>
            <div class="info-row"><span class="info-label">Peso</span><span class="info-value">${formatNum(specs.weight)} lbs</span></div>
            <div class="info-row"><span class="info-label">Tolerancias</span><span class="info-value">${escapeHtml(specs.tolerances || "—")}</span></div>
          </div>

          <div class="spec-group">
            <h2 class="section-title">Procesos y Componentes</h2>
            <div class="info-row"><span class="info-label">Procesos</span><span class="info-value">${escapeHtml((specs.processes ?? []).join(", ") || "—")}</span></div>
            <div class="info-row"><span class="info-label">Herrajes</span><span class="info-value">${escapeHtml((specs.hardware ?? []).join(", ") || "—")}</span></div>
            ${extraRows}
          </div>

          ${specs.technicalDescription ? `
          <div class="spec-group">
            <h2 class="section-title">Descripción Técnica</h2>
            <div class="notes-box">${escapeHtml(specs.technicalDescription)}</div>
          </div>` : ''}

          <div class="spec-group">
            <h2 class="section-title">Notas de Fabricación</h2>
            <div class="notes-box">${escapeHtml(specs.fabricationNotes || "Sin notas de fabricación especificadas.")}</div>
          </div>

          ${specs.installationNotes ? `
          <div class="spec-group">
            <h2 class="section-title">Instalación</h2>
            <div class="notes-box">${escapeHtml(specs.installationNotes)}</div>
          </div>` : ''}

          ${specs.internalNotes ? `
          <div class="spec-group">
            <h2 class="section-title">Notas Internas</h2>
            <div class="notes-box">${escapeHtml(specs.internalNotes)}</div>
          </div>` : ''}

        </div>
      </div>
    </div>

    <div class="title-block">
      <div class="tb-cell">
        <div class="tb-label">Nombre del Componente</div>
        <div class="tb-value">${escapeHtml(product.name)}</div>
      </div>
      <div class="tb-cell">
        <div class="tb-label">Tipo de Pieza</div>
        <div class="tb-value">${escapeHtml(specs.pieceType || "—")}</div>
      </div>
      <div class="tb-cell">
        <div class="tb-label">Código Interno</div>
        <div class="tb-value">${escapeHtml(product.internalCode || "—")}</div>
      </div>
      <div class="tb-cell">
        <div class="tb-label">Medidas Base (ANCHO×ALTO×PROF)</div>
        <div class="tb-value">${formatNum(dimensions.width)} × ${formatNum(dimensions.height)} × ${formatNum(dimensions.depth)} ${escapeHtml(units)}</div>
      </div>
    </div>
  </div>
  <script>${alertScript}</script>
  </body></html>`);
  popup.document.close();
}