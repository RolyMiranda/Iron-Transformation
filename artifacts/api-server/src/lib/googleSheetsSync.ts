import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { ReplitConnectors } from "@replit/connectors-sdk";
import {
  db,
  googleSheetSyncSettingsTable,
  projectDossierProductionLinesTable,
  projectDossierSheetLinksTable,
  projectDossiersTable,
} from "@workspace/db";
import { recordProjectActivity, reserveProjectNumber } from "./projectDossiers";
import type { ProjectAuditActor } from "./projectDossiers";
import { publishProjectDossierChange } from "./projectDossierRealtime";
import { nextProjectDossierUpdatedAt } from "./projectDossierVersion";
import { logger } from "./logger";
import { buildSafeProductionRow, dateCell, isCompletedInstallation } from "./googleSheetsSyncRules";

export { buildSafeProductionRow, isCompletedInstallation } from "./googleSheetsSyncRules";

const connectors = new ReplitConnectors();
const DEFAULT_SHEET_NAME = "CONTROL DE PRODUCCION";
const DEFAULT_POLL_INTERVAL_SECONDS = 300;
const MAX_ROWS = 1005;

type GoogleSheetsResponse = {
  spreadsheetId?: string;
  properties?: { title?: string };
  spreadsheetUrl?: string;
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
      index?: number;
      gridProperties?: { rowCount?: number; columnCount?: number };
    };
  }>;
  values?: string[][];
  range?: string;
};

export type ProductionSheetRow = {
  rowNumber: number;
  nom: string;
  startedDate: Date | null;
  workOrder: string;
  finalDate: Date | null;
  customerName: string;
  planNumber: string;
  itemName: string;
  welder: string;
  price: number | null;
  quantity: number | null;
  total: number | null;
  process: string;
  extraData: Record<string, string | null>;
  sourceHash: string;
};

export type ProductionSheetGroup = {
  externalKey: string;
  workOrder: string;
  customerName: string;
  lines: ProductionSheetRow[];
  startedDate: Date | null;
  finalDate: Date | null;
  planNumber: string | null;
  projectTitle: string | null;
  welder: string | null;
  quantity: number | null;
  total: number | null;
  process: string | null;
  status: string;
  groupHash: string;
};

export type SheetSyncSummary = {
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string | null;
  selectedSheet: string;
  availableSheets: Array<{
    title: string;
    rowCount: number;
    columnCount: number;
  }>;
  sourceRows: number;
  skippedRows: number;
  groups: number;
  created: number;
  updated: number;
  linesUpserted: number;
  warnings: string[];
  dryRun: boolean;
};

function normalize(value: string | null | undefined): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function normalizeWorkOrder(value: string | null | undefined): string {
  return normalize(value).replace(/^WO[-\s]*/i, "");
}

function parseSpreadsheetId(value: string): string {
  const match = value.trim().match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) throw new Error("El enlace de Google Sheets no contiene un ID válido.");
  return match[1];
}

function quoteSheetName(value: string): string {
  return `'${value.replace(/'/g, "''")}'`;
}

function parseDate(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const slash = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (slash) {
    const first = Number(slash[1]);
    const second = Number(slash[2]);
    const day = first > 12 ? first : second > 12 ? second : second;
    const month = first > 12 ? second : second > 12 ? first : first;
    let year = Number(slash[3]);
    if (year < 100) year += 2000;
    const date = new Date(Date.UTC(year, month - 1, day));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parseNumber(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/[$\s]/g, "");
  const commaIndex = normalized.lastIndexOf(",");
  const dotIndex = normalized.lastIndexOf(".");
  const decimalNormalized = commaIndex >= 0 && dotIndex >= 0
    ? normalized.replace(/,/g, "")
    : commaIndex >= 0
      ? (normalized.length - commaIndex - 1 <= 2 ? normalized.replace(",", ".") : normalized.replace(/,/g, ""))
      : normalized;
  const parsed = Number(decimalNormalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function columnIndex(headers: string[], aliases: string[]): number {
  const normalizedHeaders = headers.map(normalize);
  return aliases
    .map(normalize)
    .map((alias) => normalizedHeaders.indexOf(alias))
    .find((index) => index >= 0) ?? -1;
}

function cell(row: string[], index: number): string {
  return index >= 0 ? String(row[index] ?? "").trim() : "";
}

function statusFromProcess(process: string): string {
  switch (normalize(process)) {
    case "ENTREGADO":
    case "TERMINADO":
      return "complete";
    case "SOLDADURA":
      return "welding";
    case "PINTURA":
      return "fabrication";
    case "PROCESO":
    default:
      return "production";
  }
}

function processFromStatus(status: string): string {
  switch (status) {
    case "complete":
      return "ENTREGADO";
    case "welding":
      return "SOLDADURA";
    case "fabrication":
      return "PINTURA";
    case "approved":
    case "production":
    case "installation":
    case "install":
    default:
      return "PROCESO";
  }
}

function chooseSingle(values: string[]): string | null {
  const unique = [...new Set(values.map((value) => value.trim()).filter(Boolean))];
  return unique.length === 1 ? unique[0] : unique.length > 1 ? unique.join(", ") : null;
}

function minDate(values: Array<Date | null>): Date | null {
  const dates = values.filter((value): value is Date => Boolean(value));
  return dates.length ? new Date(Math.min(...dates.map((value) => value.getTime()))) : null;
}

function maxDate(values: Array<Date | null>): Date | null {
  const dates = values.filter((value): value is Date => Boolean(value));
  return dates.length ? new Date(Math.max(...dates.map((value) => value.getTime()))) : null;
}

async function sheetsJson<T>(path: string, options?: {
  method?: string;
  body?: string;
  headers?: Record<string, string>;
}): Promise<T> {
  const response = await connectors.proxy("google-sheet", path, options);
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Google Sheets devolvió ${response.status}: ${body.slice(0, 400)}`);
  }
  return JSON.parse(body) as T;
}

export async function readSpreadsheetMetadata(spreadsheetUrl: string) {
  const spreadsheetId = parseSpreadsheetId(spreadsheetUrl);
  const metadata = await sheetsJson<GoogleSheetsResponse>(
    `/v4/spreadsheets/${spreadsheetId}?fields=properties.title,spreadsheetUrl,sheets.properties`,
  );
  return {
    spreadsheetId,
    spreadsheetUrl: metadata.spreadsheetUrl ?? `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
    spreadsheetTitle: metadata.properties?.title ?? null,
    availableSheets: (metadata.sheets ?? []).flatMap((sheet) => {
      const properties = sheet.properties;
      return properties?.title
        ? [{
          title: properties.title,
          rowCount: properties.gridProperties?.rowCount ?? 0,
          columnCount: properties.gridProperties?.columnCount ?? 0,
        }]
        : [];
    }),
  };
}

export async function readProductionRows(spreadsheetId: string, sheetName: string): Promise<ProductionSheetRow[]> {
  const range = `${quoteSheetName(sheetName)}!A1:N${MAX_ROWS}`;
  const response = await sheetsJson<GoogleSheetsResponse>(
    `/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE&majorDimension=ROWS`,
  );
  const rows = response.values ?? [];
  const headers = rows[0] ?? [];
  const indexes = {
    nom: columnIndex(headers, ["NOM"]),
    startedDate: columnIndex(headers, ["FECHA INI", "FECHA INICIO"]),
    workOrder: columnIndex(headers, ["WO", "WORK ORDER"]),
    finalDate: columnIndex(headers, ["FECHA FINAL", "FECHA FIN"]),
    customerName: columnIndex(headers, ["CLIENTE", "CUSTOMER"]),
    planNumber: columnIndex(headers, ["NO PLANO", "PLANO", "PLAN"]),
    itemName: columnIndex(headers, ["NOMBRE", "DESCRIPCION", "DESCRIPTION"]),
    welder: columnIndex(headers, ["SOLDADOR", "WELDER"]),
    price: columnIndex(headers, ["PRECIO", "PRICE"]),
    quantity: columnIndex(headers, ["CANTIDAD", "QUANTITY"]),
    total: columnIndex(headers, ["TOTAL"]),
    process: columnIndex(headers, ["PROCESO", "PROCESS", "STATUS"]),
  };
  if (indexes.workOrder < 0 || indexes.customerName < 0) {
    throw new Error(`La pestaña "${sheetName}" no tiene columnas WO y CLIENTE reconocibles.`);
  }

  return rows.slice(1).flatMap((values, offset) => {
    const nonEmpty = values.some((value) => String(value ?? "").trim() !== "");
    if (!nonEmpty) return [];
    const rowNumber = offset + 2;
    const parsed = {
      rowNumber,
      nom: cell(values, indexes.nom),
      startedDate: parseDate(cell(values, indexes.startedDate)),
      workOrder: cell(values, indexes.workOrder),
      finalDate: parseDate(cell(values, indexes.finalDate)),
      customerName: cell(values, indexes.customerName),
      planNumber: cell(values, indexes.planNumber),
      itemName: cell(values, indexes.itemName),
      welder: cell(values, indexes.welder),
      price: parseNumber(cell(values, indexes.price)),
      quantity: parseNumber(cell(values, indexes.quantity)),
      total: parseNumber(cell(values, indexes.total)),
      process: cell(values, indexes.process),
      extraData: {
        "Columna 1": values[2] ? String(values[2]) : null,
        "Columna 2": values[13] ? String(values[13]) : null,
      },
      sourceHash: hash(values),
    };
    return [parsed];
  });
}

export function groupProductionRows(rows: ProductionSheetRow[]): {
  groups: ProductionSheetGroup[];
  skippedRows: number;
  warnings: string[];
} {
  const groups = new Map<string, ProductionSheetRow[]>();
  let skippedRows = 0;
  const warnings: string[] = [];
  for (const row of rows) {
    const normalizedWo = normalizeWorkOrder(row.workOrder);
    const normalizedCustomer = normalize(row.customerName);
    if (!normalizedWo || !normalizedCustomer) {
      skippedRows += 1;
      continue;
    }
    const externalKey = `${normalizedWo}::${normalizedCustomer}`;
    const current = groups.get(externalKey) ?? [];
    current.push(row);
    groups.set(externalKey, current);
  }

  const summaries = [...groups.entries()].map(([externalKey, lines]) => {
    const processValues = lines.map((line) => line.process).filter(Boolean);
    const quantities = lines.map((line) => line.quantity).filter((value): value is number => value !== null);
    const totals = lines.map((line) => line.total).filter((value): value is number => value !== null);
    const names = lines.map((line) => line.itemName).filter(Boolean);
    const process = chooseSingle(processValues) ?? processValues.at(-1) ?? null;
    return {
      externalKey,
      workOrder: lines[0].workOrder,
      customerName: lines[0].customerName,
      lines,
      startedDate: minDate(lines.map((line) => line.startedDate)),
      finalDate: maxDate(lines.map((line) => line.finalDate)),
      planNumber: chooseSingle(lines.map((line) => line.planNumber)),
      projectTitle: names.length ? (names.length === 1 ? names[0] : `${names[0]} (+${names.length - 1} piezas)`) : null,
      welder: chooseSingle(lines.map((line) => line.welder)),
      quantity: quantities.length ? quantities.reduce((sum, value) => sum + value, 0) : null,
      total: totals.length ? totals.reduce((sum, value) => sum + value, 0) : null,
      process,
      status: statusFromProcess(process ?? ""),
      groupHash: hash(lines.map((line) => line.sourceHash)),
    };
  });
  if (skippedRows) {
    warnings.push(`${skippedRows} fila(s) se omitieron porque no tienen WO y cliente suficientes para identificar un proyecto.`);
  }
  return { groups: summaries, skippedRows, warnings };
}

function serializeSummary(summary: SheetSyncSummary) {
  return {
    ...summary,
    generatedAt: new Date().toISOString(),
  };
}

async function saveSyncSettings(input: {
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetName: string;
  preview?: boolean;
  summary?: SheetSyncSummary;
  error?: string | null;
}) {
  const [settings] = await db
    .insert(googleSheetSyncSettingsTable)
    .values({
      spreadsheetId: input.spreadsheetId,
      spreadsheetUrl: input.spreadsheetUrl,
      sheetName: input.sheetName,
      pollIntervalSeconds: DEFAULT_POLL_INTERVAL_SECONDS,
      lastPreviewAt: input.preview ? new Date() : null,
      lastSyncAt: input.preview ? null : new Date(),
      lastSyncStatus: input.error ? "error" : input.preview ? "preview" : "success",
      lastSyncSummary: input.summary ? serializeSummary(input.summary) : null,
      lastError: input.error ?? null,
    })
    .onConflictDoUpdate({
      target: [googleSheetSyncSettingsTable.spreadsheetId, googleSheetSyncSettingsTable.sheetName],
      set: {
        spreadsheetUrl: input.spreadsheetUrl,
        ...(input.preview ? { lastPreviewAt: new Date() } : { lastSyncAt: new Date() }),
        lastSyncStatus: input.error ? "error" : input.preview ? "preview" : "success",
        lastSyncSummary: input.summary ? serializeSummary(input.summary) : undefined,
        lastError: input.error ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return settings;
}

export async function previewGoogleSheetSync(spreadsheetUrl: string, requestedSheetName?: string): Promise<SheetSyncSummary> {
  const metadata = await readSpreadsheetMetadata(spreadsheetUrl);
  const selectedSheet = requestedSheetName?.trim() || DEFAULT_SHEET_NAME;
  if (!metadata.availableSheets.some((sheet) => sheet.title === selectedSheet)) {
    throw new Error(`La pestaña "${selectedSheet}" no existe en la hoja.`);
  }
  const rows = await readProductionRows(metadata.spreadsheetId, selectedSheet);
  const grouped = groupProductionRows(rows);
  const summary: SheetSyncSummary = {
    ...metadata,
    selectedSheet,
    sourceRows: rows.length,
    skippedRows: grouped.skippedRows,
    groups: grouped.groups.length,
    created: 0,
    updated: 0,
    linesUpserted: 0,
    warnings: grouped.warnings,
    dryRun: true,
  };
  await saveSyncSettings({
    spreadsheetId: metadata.spreadsheetId,
    spreadsheetUrl: metadata.spreadsheetUrl,
    sheetName: selectedSheet,
    preview: true,
    summary,
  });
  return summary;
}

function dossierMatch(dossier: typeof projectDossiersTable.$inferSelect, group: ProductionSheetGroup): boolean {
  return normalizeWorkOrder(dossier.workOrder) === normalizeWorkOrder(group.workOrder)
    && normalize(dossier.customerName) === normalize(group.customerName);
}

export async function syncGoogleSheetToProjectDossiers(input: {
  spreadsheetUrl: string;
  sheetName?: string;
  actor?: ProjectAuditActor;
}): Promise<SheetSyncSummary> {
  const metadata = await readSpreadsheetMetadata(input.spreadsheetUrl);
  const selectedSheet = input.sheetName?.trim() || DEFAULT_SHEET_NAME;
  if (!metadata.availableSheets.some((sheet) => sheet.title === selectedSheet)) {
    throw new Error(`La pestaña "${selectedSheet}" no existe en la hoja.`);
  }
  const rows = await readProductionRows(metadata.spreadsheetId, selectedSheet);
  const grouped = groupProductionRows(rows);
  const dossiers = await db.select().from(projectDossiersTable);
  const links = await db.select().from(projectDossierSheetLinksTable).where(
    and(
      eq(projectDossierSheetLinksTable.spreadsheetId, metadata.spreadsheetId),
      eq(projectDossierSheetLinksTable.sheetName, selectedSheet),
    ),
  );
  const actor = input.actor ?? { id: null, name: "Google Sheets sync" };
  let created = 0;
  let updated = 0;
  let linesUpserted = 0;
  const warnings = [...grouped.warnings];

  for (const group of grouped.groups) {
    const existingLink = links.find((link) => link.externalKey === group.externalKey);
    let dossier = existingLink
      ? dossiers.find((item) => item.id === existingLink.projectDossierId)
      : dossiers.find((item) => dossierMatch(item, group));
    const wasExisting = Boolean(dossier);
    const nextStatus = group.status;
    const productionNotes = [
      `Google Sheets: ${group.lines.length} línea(s).`,
      group.projectTitle ? `Piezas: ${group.lines.map((line) => line.itemName).filter(Boolean).slice(0, 8).join("; ")}` : null,
    ].filter(Boolean).join(" ");

    if (!dossier) {
      const [createdDossier] = await db.insert(projectDossiersTable).values({
        projectNumber: await reserveProjectNumber(),
        quoteId: null,
        orderId: null,
        customerId: null,
        source: "google_sheet",
        customerName: group.customerName,
        customerEmail: null,
        customerPhone: null,
        city: null,
        projectTitle: group.projectTitle,
        projectDescription: "Importado desde la hoja de control de producción.",
        actionType: "call",
        status: nextStatus,
        receivedDate: group.startedDate ?? new Date(),
        workOrder: group.workOrder,
        finalDate: group.finalDate,
        planNumber: group.planNumber,
        welder: group.welder,
        quantity: group.quantity,
        total: group.total,
        measurementStatus: "pending",
        priority: "normal",
        productionOwner: null,
        material: null,
        finish: null,
        plannedInstallDate: null,
        completionPercent: nextStatus === "complete" ? 100 : 0,
        blocker: null,
        productionNotes,
        internalNotes: null,
        nextFollowUpAt: null,
      }).returning();
      dossier = createdDossier;
      if (!dossier) throw new Error(`No se pudo crear el expediente para ${group.externalKey}.`);
      created += 1;
      await recordProjectActivity({
        projectDossierId: dossier.id,
        action: "google_sheet_imported",
        description: `Importó el WO ${group.workOrder} desde Google Sheets.`,
        actor,
        metadata: { spreadsheetId: metadata.spreadsheetId, sheetName: selectedSheet, externalKey: group.externalKey, lines: group.lines.length },
      });
    } else {
      const [updatedDossier] = await db.update(projectDossiersTable).set({
        customerName: dossier.customerName || group.customerName,
        projectTitle: dossier.projectTitle || group.projectTitle,
        receivedDate: group.startedDate ?? dossier.receivedDate,
        workOrder: group.workOrder,
        finalDate: group.finalDate,
        planNumber: group.planNumber ?? dossier.planNumber,
        welder: group.welder ?? dossier.welder,
        quantity: group.quantity ?? dossier.quantity,
        total: group.total ?? dossier.total,
        status: dossier.status === "lost" ? dossier.status : nextStatus,
        completionPercent: nextStatus === "complete" ? 100 : dossier.completionPercent,
        productionNotes,
        updatedAt: nextProjectDossierUpdatedAt(),
      }).where(eq(projectDossiersTable.id, dossier.id)).returning();
      dossier = updatedDossier ?? dossier;
      updated += 1;
    }

    for (const line of group.lines) {
      const sourceKey = `${metadata.spreadsheetId}:${selectedSheet}:${line.rowNumber}`;
      await db.insert(projectDossierProductionLinesTable).values({
        projectDossierId: dossier.id,
        spreadsheetId: metadata.spreadsheetId,
        sheetName: selectedSheet,
        sourceRowNumber: line.rowNumber,
        sourceKey,
        sourceHash: line.sourceHash,
        nom: line.nom || null,
        startedDate: line.startedDate,
        workOrder: line.workOrder || null,
        finalDate: line.finalDate,
        customerName: line.customerName || null,
        planNumber: line.planNumber || null,
        itemName: line.itemName || null,
        welder: line.welder || null,
        price: line.price,
        quantity: line.quantity,
        total: line.total,
        process: line.process || null,
        extraData: line.extraData,
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      }).onConflictDoUpdate({
        target: projectDossierProductionLinesTable.sourceKey,
        set: {
          projectDossierId: dossier.id,
          sourceHash: line.sourceHash,
          nom: line.nom || null,
          startedDate: line.startedDate,
          workOrder: line.workOrder || null,
          finalDate: line.finalDate,
          customerName: line.customerName || null,
          planNumber: line.planNumber || null,
          itemName: line.itemName || null,
          welder: line.welder || null,
          price: line.price,
          quantity: line.quantity,
          total: line.total,
          process: line.process || null,
          extraData: line.extraData,
          lastSyncedAt: new Date(),
          updatedAt: new Date(),
        },
      });
      linesUpserted += 1;
    }

    await db.insert(projectDossierSheetLinksTable).values({
      projectDossierId: dossier.id,
      spreadsheetId: metadata.spreadsheetId,
      sheetName: selectedSheet,
      externalKey: group.externalKey,
      lastRemoteHash: group.groupHash,
      lastSyncedAt: new Date(),
      lastError: null,
      updatedAt: new Date(),
    }).onConflictDoUpdate({
      target: [
        projectDossierSheetLinksTable.spreadsheetId,
        projectDossierSheetLinksTable.sheetName,
        projectDossierSheetLinksTable.externalKey,
      ],
      set: {
        projectDossierId: dossier.id,
        lastRemoteHash: group.groupHash,
        lastSyncedAt: new Date(),
        lastError: null,
        updatedAt: new Date(),
      },
    });

    if (wasExisting) {
      await publishProjectDossierChange({
        dossierId: dossier.id,
        changeType: "google_sheet_sync",
      });
    }
  }

  const summary: SheetSyncSummary = {
    ...metadata,
    selectedSheet,
    sourceRows: rows.length,
    skippedRows: grouped.skippedRows,
    groups: grouped.groups.length,
    created,
    updated,
    linesUpserted,
    warnings,
    dryRun: false,
  };
  await saveSyncSettings({
    spreadsheetId: metadata.spreadsheetId,
    spreadsheetUrl: metadata.spreadsheetUrl,
    sheetName: selectedSheet,
    summary,
  });
  return summary;
}

export async function pushDossierToGoogleSheet(projectDossierId: number): Promise<void> {
  const [dossier] = await db.select().from(projectDossiersTable).where(eq(projectDossiersTable.id, projectDossierId)).limit(1);
  if (!dossier) return;
  if (!isCompletedInstallation(dossier)) return;
  const links = await db.select().from(projectDossierSheetLinksTable).where(eq(projectDossierSheetLinksTable.projectDossierId, projectDossierId));
  if (!links.length) return;
  const lines = await db.select().from(projectDossierProductionLinesTable).where(eq(projectDossierProductionLinesTable.projectDossierId, projectDossierId));
  const process = processFromStatus(dossier.status);
  for (const link of links) {
    const linkLines = lines.filter((line) => line.spreadsheetId === link.spreadsheetId && line.sheetName === link.sheetName);
    if (!linkLines.length) continue;
    const singleLine = linkLines.length === 1;
    const data = linkLines.map((line) => {
      const row = buildSafeProductionRow({
        nom: line.nom,
        receivedDate: dossier.receivedDate,
        workOrder: dossier.workOrder ?? line.workOrder,
        finalDate: dossier.finalDate ?? line.finalDate,
        planNumber: line.planNumber,
        itemName: line.itemName,
        welder: dossier.welder ?? line.welder,
        price: line.price,
        quantity: line.quantity,
        total: line.total,
        process,
        extraData: line.extraData,
        singleLine,
        dossierPrice: dossier.price,
        dossierQuantity: dossier.quantity,
        dossierTotal: dossier.total,
      });
      return { range: `${quoteSheetName(link.sheetName)}!A${line.sourceRowNumber}:N${line.sourceRowNumber}`, values: [row] };
    });
    const response = await connectors.proxy("google-sheet", `/v4/spreadsheets/${link.spreadsheetId}/values:batchUpdate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ valueInputOption: "USER_ENTERED", data }),
    });
    if (!response.ok) {
      const body = await response.text();
      await db.update(projectDossierSheetLinksTable).set({ lastError: body.slice(0, 500), updatedAt: new Date() }).where(eq(projectDossierSheetLinksTable.id, link.id));
      throw new Error(`No se pudo actualizar Google Sheets: ${response.status}`);
    }
    const remoteRows = data.map((item) => item.values[0]);
    const rowsById = new Map(linkLines.map((line, index) => [line.id, { line, values: remoteRows[index] }]));
    for (const { line, values } of rowsById.values()) {
      await db.update(projectDossierProductionLinesTable).set({
        sourceHash: hash(values),
        workOrder: dossier.workOrder,
        startedDate: dossier.receivedDate,
        finalDate: dossier.finalDate,
        customerName: dossier.customerName,
        welder: dossier.welder,
        process,
        ...(singleLine ? {
          price: dossier.price,
          quantity: dossier.quantity,
          total: dossier.total,
        } : {}),
        lastSyncedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(projectDossierProductionLinesTable.id, line.id));
    }
    await db.update(projectDossierSheetLinksTable).set({
      lastRemoteHash: hash(remoteRows),
      lastSyncedAt: new Date(),
      lastError: null,
      updatedAt: new Date(),
    }).where(eq(projectDossierSheetLinksTable.id, link.id));
  }
}

export async function getGoogleSheetSyncSettings() {
  return db.select().from(googleSheetSyncSettingsTable).orderBy(googleSheetSyncSettingsTable.updatedAt);
}

let pollerStarted = false;

export function startGoogleSheetSyncPoller() {
  if (pollerStarted) return;
  pollerStarted = true;
  const run = async () => {
    const settings = await db.select().from(googleSheetSyncSettingsTable).where(eq(googleSheetSyncSettingsTable.enabled, true));
    for (const setting of settings) {
      const due = !setting.lastSyncAt
        || Date.now() - setting.lastSyncAt.getTime() >= setting.pollIntervalSeconds * 1000;
      if (!due) continue;
      try {
        await syncGoogleSheetToProjectDossiers({
          spreadsheetUrl: setting.spreadsheetUrl,
          sheetName: setting.sheetName,
        });
      } catch (error) {
        logger.warn({ err: error, spreadsheetId: setting.spreadsheetId }, "Google Sheets sync poll failed");
        await db.update(googleSheetSyncSettingsTable).set({
          lastSyncStatus: "error",
          lastError: error instanceof Error ? error.message : "Error desconocido",
          updatedAt: new Date(),
        }).where(eq(googleSheetSyncSettingsTable.id, setting.id));
      }
    }
  };
  setInterval(() => void run(), DEFAULT_POLL_INTERVAL_SECONDS * 1000);
  void run();
}