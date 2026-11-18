export type CampaignImportContact = { email: string; name?: string; company?: string; city?: string };

/** CSV/TSV reader with quoted commas, escaped quotes and optional column headers. */
export function parseCampaignContactImport(input: string): CampaignImportContact[] {
  const text = input.replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error("Pega los contactos o elige un archivo CSV.");
  const firstLine = text.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes("\t") ? "\t" : firstLine.includes(";") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && (char === delimiter || char === "\n")) {
      row.push(cell.trim()); cell = "";
      if (char === "\n") { if (row.some(Boolean)) rows.push(row); row = []; }
    } else if (char !== "\r") cell += char;
  }
  if (quoted) throw new Error("Hay comillas sin cerrar en el archivo.");
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  const header = rows[0]?.map((value) => value.toLowerCase());
  const emailColumn = header?.findIndex((value) => ["email", "e-mail", "correo", "correo electrónico"].includes(value)) ?? -1;
  const hasHeader = emailColumn >= 0;
  const column = (names: string[]) => header?.findIndex((value) => names.includes(value)) ?? -1;
  const contacts = rows.slice(hasHeader ? 1 : 0).map((values, index) => {
    const emailIndex = hasHeader ? emailColumn : values.findIndex((value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
    const email = values[emailIndex]?.toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error(`Correo inválido en la fila ${index + (hasHeader ? 2 : 1)}.`);
    const name = values[hasHeader ? column(["name", "nombre", "full name", "nombre completo"]) : emailIndex === 0 ? 1 : 0];
    const company = hasHeader ? values[column(["company", "empresa"])] : undefined;
    const city = hasHeader ? values[column(["city", "ciudad"])] : undefined;
    return { email, ...(name ? { name } : {}), ...(company ? { company } : {}), ...(city ? { city } : {}) };
  });
  if (!contacts.length || contacts.length > 1000) throw new Error("Importa entre 1 y 1.000 contactos por lote.");
  return [...new Map(contacts.map((contact) => [contact.email, contact])).values()];
}
