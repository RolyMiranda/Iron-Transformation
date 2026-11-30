import { z } from "zod";
import { isValidQuoteContactEmail, isValidQuotePhone } from "./quoteContact.ts";

export const QUOTE_WORKFLOW_STAGES = [
  { stage: 0, label: "Lead nuevo", overdueAfterDays: 1 },
  { stage: 1, label: "Contactado", overdueAfterDays: 1 },
  { stage: 2, label: "Visita y medidas", overdueAfterDays: 3 },
  { stage: 3, label: "Cotización enviada", overdueAfterDays: 7 },
  { stage: 4, label: "Aprobado y depósito", overdueAfterDays: 3 },
  { stage: 5, label: "En producción", overdueAfterDays: 14 },
  { stage: 6, label: "Instalación agendada", overdueAfterDays: 7 },
  { stage: 7, label: "Instalado", overdueAfterDays: 1 },
  { stage: 8, label: "Facturado", overdueAfterDays: 15 },
  { stage: 9, label: "Pagado", overdueAfterDays: 3 },
  { stage: 10, label: "Cerrada", overdueAfterDays: null },
] as const;

export const QUOTE_WORKFLOW_LOST_REASONS = [
  "Precio",
  "Tiempo de entrega",
  "Se fue con la competencia",
  "No contestó",
  "Fuera del área de servicio",
  "Otro",
] as const;
export const QUOTE_WORKFLOW_STALE_LEAD_DAYS = 7;

const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const nullableBool = z.boolean().nullable();
const nullableMoney = z.number().finite().min(0).nullable();

export const quoteWorkflowDataSchema = z.object({
  manualChannel: z.enum([
    "web_form",
    "google_ads",
    "phone",
    "web_chat",
    "referral",
    "contractor",
    "social",
  ]).nullable().optional(),
  contactDate: dateOnly.nullable().optional(),
  desiredDate: dateOnly.nullable().optional(),
  contactNotes: z.string().max(12000).nullable().optional(),
  siteVisitDate: dateOnly.nullable().optional(),
  siteMeasurements: z.string().max(12000).nullable().optional(),
  sitePhotosTaken: nullableBool.optional(),
  visitNotes: z.string().max(12000).nullable().optional(),
  quoteSentAt: dateOnly.nullable().optional(),
  materialCost: nullableMoney.optional(),
  fabricationCost: nullableMoney.optional(),
  finishCost: nullableMoney.optional(),
  installationCost: nullableMoney.optional(),
  otherCost: nullableMoney.optional(),
  validityDays: z.union([z.literal(15), z.literal(30)]).nullable().optional(),
  followupDay1: nullableBool.optional(),
  followupDay3: nullableBool.optional(),
  followupDay7: nullableBool.optional(),
  approvalDate: dateOnly.nullable().optional(),
  contractSigned: nullableBool.optional(),
  lienNoticeSent: nullableBool.optional(),
  contractorTerms: z.enum(["net15", "net30", "deposit50"]).nullable().optional(),
  contractorDocumentsSent: nullableBool.optional(),
  depositAmount: nullableMoney.optional(),
  paymentMethod: z.enum(["card", "ach", "zelle", "check", "cash"]).nullable().optional(),
  shopDrawingApproved: nullableBool.optional(),
  materialPurchased: nullableBool.optional(),
  qualityReview: nullableBool.optional(),
  productionCompletionDate: dateOnly.nullable().optional(),
  installationDate: dateOnly.nullable().optional(),
  installerName: z.string().max(160).nullable().optional(),
  installationConfirmed: nullableBool.optional(),
  finalPhotosTaken: nullableBool.optional(),
  customerTestPassed: nullableBool.optional(),
  acceptanceSigned: nullableBool.optional(),
  changeOrderAmount: nullableMoney.optional(),
  installationNotes: z.string().max(12000).nullable().optional(),
  invoiceDate: dateOnly.nullable().optional(),
  lienWaiverSent: nullableBool.optional(),
  amountPaid: nullableMoney.optional(),
  paymentDate: dateOnly.nullable().optional(),
  warrantySent: nullableBool.optional(),
  reviewRequested: nullableBool.optional(),
  offlineConversionUploaded: nullableBool.optional(),
}).strict();

export type QuoteWorkflowData = z.infer<typeof quoteWorkflowDataSchema>;
export type QuoteWorkflowStage = (typeof QUOTE_WORKFLOW_STAGES)[number]["stage"];
export type QuoteWorkflowChannel = NonNullable<QuoteWorkflowData["manualChannel"]>;

export type LegacyQuoteWorkflowInput = {
  status: string;
  followUpStatus: string | null;
  pageSource: string | null;
  gclid: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  customerType: string | null;
};

export function isQuoteWorkflowStage(value: number): value is QuoteWorkflowStage {
  return Number.isInteger(value) && value >= 0 && value <= 10;
}

export function canAdvanceQuoteWorkflowWithIncomplete(stage: number, missingFields: string[]): boolean {
  return stage === 0 && !missingFields.includes("Teléfono o correo válido");
}

export function getQuoteWorkflowStageLabel(stage: number): string {
  return QUOTE_WORKFLOW_STAGES.find((item) => item.stage === stage)?.label ?? "Etapa desconocida";
}

export function getQuoteWorkflowChannel(input: Pick<
  LegacyQuoteWorkflowInput,
  "pageSource" | "gclid" | "utmSource" | "utmMedium" | "status"
>): QuoteWorkflowChannel {
  const source = input.pageSource?.toLowerCase() ?? "";
  const utmSource = input.utmSource?.toLowerCase() ?? "";
  const utmMedium = input.utmMedium?.toLowerCase() ?? "";
  if (input.gclid || input.utmSource || input.utmMedium) {
    if (
      input.gclid ||
      ["google", "googleads", "google-ads"].includes(utmSource.replace(/[\s_-]/g, "")) ||
      /cpc|paid.?search/.test(utmMedium)
    ) return "google_ads";
  }
  if (/facebook|instagram|tiktok|social/.test(`${utmSource} ${utmMedium}`)) return "social";
  if (/referral|referido/.test(`${utmSource} ${utmMedium}`)) return "referral";
  if (/vapi|phone|call/.test(source)) return "phone";
  if (input.status === "chat-lead" || /chat|assistant/.test(source)) return "web_chat";
  if (/referral|referido/.test(source)) return "referral";
  if (/contractor|builder|contratista/.test(source)) return "contractor";
  if (/social|instagram|facebook|tiktok/.test(source)) return "social";
  return "web_form";
}

export function isGoogleAdsWorkflowChannel(channel: string | null | undefined): boolean {
  return channel === "google_ads";
}

export function mapLegacyQuoteToWorkflowStage(input: {
  quote: LegacyQuoteWorkflowInput;
  orderPaymentStatus?: string | null;
  dossierStatus?: string | null;
}): { stage: QuoteWorkflowStage; lost: boolean } {
  const { quote, orderPaymentStatus, dossierStatus } = input;
  const lost = quote.status === "rejected" || dossierStatus === "lost";
  if (lost) {
    const inferred = mapLegacyQuoteToWorkflowStage({
      quote: {
        ...quote,
        status: quote.status === "rejected" ? "pending" : quote.status,
      },
      orderPaymentStatus,
      dossierStatus: dossierStatus === "lost" ? null : dossierStatus,
    });
    return { stage: inferred.stage, lost: true };
  }
  if (orderPaymentStatus === "paid") return { stage: 9, lost: false };
  if (dossierStatus === "complete") return { stage: 7, lost: false };
  if (dossierStatus === "installation" || dossierStatus === "install") return { stage: 6, lost: false };
  if (["production", "fabrication", "welding", "design", "blocked", "on_hold"].includes(dossierStatus ?? "")) {
    return { stage: 5, lost: false };
  }
  if (quote.status === "accepted" || dossierStatus === "approved") return { stage: 4, lost: false };

  switch (quote.followUpStatus) {
    case "contacted":
      return { stage: 1, lost: false };
    case "visit_scheduled":
    case "visited":
    case "awaiting_final_price":
      return { stage: 2, lost: false };
    case "price_sent":
    case "awaiting_customer":
    case "follow_up":
    case "closed":
      return { stage: 3, lost: false };
    case "needs_review":
    default:
      return { stage: quote.status === "reviewed" ? 1 : 0, lost: false };
  }
}

export function calculateQuoteWorkflowTotal(data: QuoteWorkflowData): number {
  return [
    data.materialCost,
    data.fabricationCost,
    data.finishCost,
    data.installationCost,
    data.otherCost,
  ].reduce<number>((sum, value) => sum + (typeof value === "number" ? value : 0), 0);
}

export function calculateQuoteWorkflowBalance(data: QuoteWorkflowData): number {
  const total = calculateQuoteWorkflowTotal(data);
  const changeOrders = typeof data.changeOrderAmount === "number" ? data.changeOrderAmount : 0;
  const deposit = typeof data.depositAmount === "number" ? data.depositAmount : 0;
  return Math.max(0, total + changeOrders - deposit);
}

function nonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !dateOnly.safeParse(value).success) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function hasAnsweredBoolean(value: unknown): boolean {
  return typeof value === "boolean";
}

export function getMissingQuoteWorkflowFields(input: {
  stage: QuoteWorkflowStage;
  quote: {
    customerName: string;
    customerPhone: string | null;
    customerEmail: string | null;
    siteAddress: string | null;
    projectType: string;
    customerType: string | null;
    notes: string | null;
    pageSource: string | null;
    gclid: string | null;
    utmSource: string | null;
    utmMedium: string | null;
    status: string;
  };
  data: QuoteWorkflowData;
  quoteNumber: string | null;
  invoiceNumber: string | null;
}): string[] {
  const { stage, quote, data, quoteNumber, invoiceNumber } = input;
  const missing: string[] = [];
  const clientType = quote.customerType ?? "";
  const channel = quote.pageSource === "admin-manual"
    ? data.manualChannel
    : getQuoteWorkflowChannel(quote);
  const total = calculateQuoteWorkflowTotal(data);

  if (stage === 0) {
    if (!nonEmpty(quote.customerName)) missing.push("Nombre del cliente");
    const validPhone = typeof quote.customerPhone === "string" && isValidQuotePhone(quote.customerPhone);
    const validEmail = isValidQuoteContactEmail(quote.customerEmail, true);
    if (!validPhone && !validEmail) missing.push("Teléfono o correo válido");
    if (!nonEmpty(quote.siteAddress) || quote.siteAddress.trim().length < 3) {
      missing.push("Dirección del proyecto");
    }
    if (!clientType) missing.push("Tipo de cliente");
    if (!nonEmpty(quote.projectType)) missing.push("Tipo de trabajo");
    if (!nonEmpty(quote.notes)) missing.push("Descripción del proyecto");
    if (!channel) missing.push("Canal de la cotización");
  }

  if (stage === 1) {
    if (!validDate(data.contactDate)) missing.push("Fecha de contacto");
    if (!validDate(data.desiredDate)) missing.push("Fecha deseada del trabajo");
  }

  if (stage === 2) {
    if (!validDate(data.siteVisitDate)) missing.push("Fecha de visita");
    if (!nonEmpty(data.siteMeasurements)) missing.push("Medidas del sitio");
    if (!hasAnsweredBoolean(data.sitePhotosTaken)) missing.push("Confirmación de fotos del sitio");
  }

  if (stage === 3) {
    if (!quoteNumber) missing.push("Número de cotización");
    if (!validDate(data.quoteSentAt)) missing.push("Fecha de envío");
    if (!(typeof data.materialCost === "number" && data.materialCost > 0)) missing.push("Costo de material mayor que 0");
    if (!(typeof data.fabricationCost === "number" && data.fabricationCost > 0)) missing.push("Costo de fabricación mayor que 0");
    if (!(typeof data.installationCost === "number" && data.installationCost > 0)) missing.push("Costo de instalación mayor que 0");
    if (data.validityDays !== 15 && data.validityDays !== 30) missing.push("Validez de la cotización");
  }

  if (stage === 4) {
    if (!validDate(data.approvalDate)) missing.push("Fecha de aprobación");
    if (!hasAnsweredBoolean(data.contractSigned)) missing.push("Estado del contrato firmado");
    if (clientType === "homeowner" && total > 2500 && !hasAnsweredBoolean(data.lienNoticeSent)) {
      missing.push("Aviso lien para proyecto residencial");
    }
    if (clientType === "contractor") {
      if (!data.contractorTerms) missing.push("Términos para contratista");
      if (!hasAnsweredBoolean(data.contractorDocumentsSent)) missing.push("Confirmación de COI y W-9");
    } else {
      if (!(typeof data.depositAmount === "number" && data.depositAmount > 0)) missing.push("Monto del depósito mayor que 0");
      if (!data.paymentMethod) missing.push("Método de pago del depósito");
    }
  }

  if (stage === 5) {
    if (!hasAnsweredBoolean(data.shopDrawingApproved)) missing.push("Aprobación del dibujo de taller");
    if (!hasAnsweredBoolean(data.materialPurchased)) missing.push("Confirmación de material comprado");
    if (!hasAnsweredBoolean(data.qualityReview)) missing.push("Revisión de calidad");
    if (!validDate(data.productionCompletionDate)) missing.push("Fecha de terminación de producción");
  }

  if (stage === 6) {
    if (!validDate(data.installationDate)) missing.push("Fecha de instalación");
    if (!nonEmpty(data.installerName)) missing.push("Técnico responsable");
    if (!hasAnsweredBoolean(data.installationConfirmed)) missing.push("Confirmación del cliente");
  }

  if (stage === 7) {
    if (!hasAnsweredBoolean(data.finalPhotosTaken)) missing.push("Fotos finales");
    if (!hasAnsweredBoolean(data.customerTestPassed)) missing.push("Prueba de funcionamiento");
    if (!hasAnsweredBoolean(data.acceptanceSigned)) missing.push("Firma de conformidad");
  }

  if (stage === 8) {
    if (!invoiceNumber) missing.push("Número de factura");
    if (!validDate(data.invoiceDate)) missing.push("Fecha de factura");
    if (clientType === "contractor" && !hasAnsweredBoolean(data.lienWaiverSent)) {
      missing.push("Confirmación de lien waiver");
    }
  }

  if (stage === 9) {
    if (!(typeof data.amountPaid === "number" && data.amountPaid > 0)) missing.push("Monto pagado mayor que 0");
    if (!validDate(data.paymentDate)) missing.push("Fecha de pago");
    if (!hasAnsweredBoolean(data.warrantySent)) missing.push("Confirmación de recibo y garantía");
    if (!hasAnsweredBoolean(data.reviewRequested)) missing.push("Confirmación de solicitud de reseña");
    if (isGoogleAdsWorkflowChannel(channel) && !hasAnsweredBoolean(data.offlineConversionUploaded)) {
      missing.push("Estado de conversión offline de Google Ads");
    }
  }

  return missing;
}

export function isQuoteWorkflowOverdue(stage: number, stageEnteredAt: Date, now = new Date()): boolean {
  const threshold = QUOTE_WORKFLOW_STAGES.find((item) => item.stage === stage)?.overdueAfterDays;
  if (threshold === null || threshold === undefined) return false;
  return now.getTime() - stageEnteredAt.getTime() > threshold * 24 * 60 * 60 * 1000;
}

export function isStaleUncontactedQuoteLead(input: {
  stage: number;
  hasContactDate: boolean;
  stageEnteredAt: Date;
  now?: Date;
}): boolean {
  const now = input.now ?? new Date();
  return input.stage === 0
    && !input.hasContactDate
    && now.getTime() - input.stageEnteredAt.getTime()
      > QUOTE_WORKFLOW_STALE_LEAD_DAYS * 24 * 60 * 60 * 1000;
}

export function getQuoteWorkflowStageForLegacyFollowUp(followUpStatus: string): QuoteWorkflowStage {
  return mapLegacyQuoteToWorkflowStage({
    quote: {
      status: "reviewed",
      followUpStatus,
      pageSource: null,
      gclid: null,
      utmSource: null,
      utmMedium: null,
      customerType: null,
    },
  }).stage;
}
