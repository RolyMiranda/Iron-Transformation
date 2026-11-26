export type WholesaleConfig = {
  enabled: boolean;
  dailyMinutes: number;
  workdays: number[];
  holidays: string[];
  finishDays: number;
  safetyDays: number;
  pickupAddress: string;
  pickupHours: string;
  taxBasisPoints: number | null;
  taxApproved: boolean;
  policiesApproved: boolean;
  policyEn: string;
  policyEs: string;
  catalogApproved: boolean;
};
export const defaultWholesaleConfig: WholesaleConfig = {
  enabled: false, dailyMinutes: 0, workdays: [], holidays: [], finishDays: 0, safetyDays: 0,
  pickupAddress: "", pickupHours: "", taxBasisPoints: null, taxApproved: false,
  policiesApproved: false, policyEn: "", policyEs: "", catalogApproved: false,
};
export type WholesalePrice = { id: string; amount: number; packUnits: number; minimumUnits: number };
export type WholesaleVariant = {
  id: string; modelKey: string; sku: string; name: string; nameEs: string;
  description: string; descriptionEs: string; material: string; dimensions: string;
  weightOz: number; minutesPerUnit: number; images: string[]; active: boolean;
  technicalSheetId: number | null; publicDownloadUrl: string; prices: WholesalePrice[];
  version?:number;storage?:"draft"|"stripe";brand?:string;gtin?:string;mpn?:string;
  identifierExists?:boolean;googleProductCategory?:string;merchantIssues?:string[];
};
export function hasDuplicateTechnicalSheetLink(
  variant: Pick<WholesaleVariant, "id" | "technicalSheetId">,
  variants: WholesaleVariant[],
): boolean {
  return variant.technicalSheetId != null
    && variants.some((item) => item.technicalSheetId === variant.technicalSheetId && item.id !== variant.id);
}
export type WholesaleLine = {
  variantId: string; sku: string; name: string; priceId: string; quantity: number;
  packUnits: number; units: number; unitAmount: number; amount: number; minutes: number;
};
export function variantProblems(v: WholesaleVariant): string[] {
  return [
    !v.modelKey && "Modelo", !v.sku && "SKU", !v.name && "Nombre EN", !v.nameEs && "Nombre ES",
    !v.description && "Descripción EN", !v.descriptionEs && "Descripción ES",
    !v.material && "Material", !v.dimensions && "Dimensiones",
    !(v.weightOz > 0) && "Peso", !(v.minutesPerUnit > 0) && "Minutos por pieza",
    !v.images.length && "Imágenes", !v.prices.some(p => p.packUnits === 1 && p.minimumUnits === 1 && p.amount > 0) && "Precio unitario base",
  ].filter(Boolean) as string[];
}
export function configProblems(c: WholesaleConfig): string[] {
  return [
    !(c.dailyMinutes > 0) && "Capacidad diaria", !c.workdays.length && "Días laborables",
    !c.pickupAddress && "Dirección de recogida", !c.pickupHours && "Horario de recogida",
    (!c.taxApproved || c.taxBasisPoints === null) && "Tratamiento fiscal aprobado",
    (!c.policiesApproved || !c.policyEn || !c.policyEs) && "Políticas EN/ES aprobadas",
    !c.catalogApproved && "Catálogo aprobado",
  ].filter(Boolean) as string[];
}
export function priceCart(cart: { variantId: string; packUnits: number; quantity: number }[], variants: WholesaleVariant[]) {
  if (!cart.length || cart.length > 50) throw new Error("Carrito vacío o demasiado grande");
  const merged = new Map<string, { variantId: string; packUnits: number; quantity: number }>();
  for (const item of cart) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10000
      || !Number.isInteger(item.packUnits) || item.packUnits < 1 || item.packUnits > 10000) throw new Error("Cantidad o pack inválido");
    const key = `${item.variantId}:${item.packUnits}`;
    const old = merged.get(key);
    merged.set(key, { ...item, quantity: item.quantity + (old?.quantity ?? 0) });
  }
  const lines: WholesaleLine[] = [];
  for (const item of merged.values()) {
    if (item.quantity > 10000 || item.quantity * item.packUnits > 100000) throw new Error("Cantidad máxima excedida");
    const v = variants.find(x => x.id === item.variantId);
    if (!v?.active || variantProblems(v).length) throw new Error("Variante no disponible para compra");
    // Unit tiers apply ONLY to standalone units of the same variant. Packs never stack discounts.
    const candidates = v.prices.filter(p => p.packUnits === item.packUnits && p.minimumUnits <= item.quantity * item.packUnits);
    candidates.sort((a, b) => b.minimumUnits - a.minimumUnits);
    const p = candidates[0];
    if (!p || p.amount <= 0) throw new Error("No hay precio para esta cantidad o pack");
    const units = item.quantity * p.packUnits;
    lines.push({ variantId: v.id, sku: v.sku, name: v.name, priceId: p.id,
      quantity: item.quantity, packUnits: p.packUnits, units, unitAmount: p.amount,
      amount: p.amount * item.quantity, minutes: units * v.minutesPerUnit });
  }
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  if (!Number.isSafeInteger(subtotal) || subtotal > 99999999) throw new Error("Total fuera del límite permitido");
  return { lines, subtotal, minutes: lines.reduce((s, l) => s + l.minutes, 0) };
}

// All calendar arithmetic is in workshop calendar dates (America/New_York), never local browser time.
export function workshopDate(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
function nextDay(day: string) {
  const d = new Date(day + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10);
}
export function allocateCapacity(minutes: number, config: WholesaleConfig, used: Record<string, number>, start = workshopDate()) {
  if (!(minutes > 0) || config.dailyMinutes <= 0 || !config.workdays.length) throw new Error("Configura la capacidad real del taller");
  const allocations: Record<string, number> = {};
  let day = start, remaining = minutes, iterations = 0;
  const working = (d: string) => config.workdays.includes(new Date(d + "T12:00:00Z").getUTCDay()) && !config.holidays.includes(d);
  // Always promise from the next workshop day: today's elapsed capacity is not known.
  while (remaining > 0 && iterations++ < 730) {
    day = nextDay(day);
    if (!working(day)) continue;
    const available = Math.max(0, config.dailyMinutes - (used[day] || 0));
    if (!available) continue;
    const take = Math.min(available, remaining); allocations[day] = take; remaining -= take;
  }
  if (remaining > 0) throw new Error("No hay capacidad disponible en los próximos dos años");
  let extra = config.finishDays + config.safetyDays;
  while (extra > 0 && iterations++ < 1000) { day = nextDay(day); if (working(day)) extra--; }
  if (extra > 0) throw new Error("Plazo fuera de rango");
  return { allocations, promisedDate: day };
}

export const wholesaleTransitions: Record<string, string[]> = {
  pending: ["cancelled"], queued: ["manufacturing", "refund_pending"],
  manufacturing: ["ready"], ready: ["collected"], refund_pending: ["refunded"],
  refunded: [], cancelled: [], collected: [],
};
export function assertTransition(current: string, next: string) {
  if (!wholesaleTransitions[current]?.includes(next)) throw new Error(`No se permite cambiar de ${current} a ${next}`);
}

export function assertConfirmedWholesalePayment(input: {
  sessionId:string; sessionMode:boolean; sessionStatus:string|null; sessionPayment:string;
  currency:string|null; total:number|null; intentMode:boolean; intentStatus:string;
  received:number; eventId:string; eventSessionId:string; eventMode:boolean;
},expected:number) {
  if(input.sessionMode || input.intentMode || input.eventMode || !input.eventId
    || input.eventSessionId!==input.sessionId || input.sessionStatus!=="complete"
    || input.sessionPayment!=="paid" || input.intentStatus!=="succeeded"
    || input.currency!=="usd" || input.total!==expected || input.received!==expected)
    throw new Error("El proveedor aún no confirmó el pago de prueba completo de este pedido");
}
