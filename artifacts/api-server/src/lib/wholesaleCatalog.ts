import { pool } from "@workspace/db";
import { getStripeSync, getUncachableStripeClient, wholesaleStripeReady, wholesaleStripeAccountId } from "./wholesaleStripe";
import { defaultWholesaleConfig, hasDuplicateTechnicalSheetLink, variantProblems, type WholesaleConfig, type WholesaleVariant } from "./wholesaleRules";
import {wholesaleStripePaused} from "./wholesaleStripe";
import {wholesaleDrafts,saveWholesaleDraft} from "./wholesaleDrafts";

export async function wholesaleConfig(client: Pick<typeof pool, "query"> = pool): Promise<{ config: WholesaleConfig; version: number }> {
  const { rows } = await client.query("SELECT config,version FROM shop_wholesale_settings WHERE id=1");
  return { config: { ...defaultWholesaleConfig, ...rows[0]?.config,...(wholesaleStripePaused?{enabled:false}:{}) }, version: rows[0]?.version ?? 1 };
}
export async function wholesaleCatalog(): Promise<WholesaleVariant[]> {
  const drafts=await wholesaleDrafts();
  if (!wholesaleStripeReady) return drafts;
  const { rows } = await pool.query(`SELECT p.id,p.name,p.description,p.images,p.active,p.metadata,
    COALESCE(jsonb_agg(jsonb_build_object('id',pr.id,'amount',pr.unit_amount,'packUnits',
      COALESCE(pr.metadata->>'packUnits','1')::integer,'minimumUnits',COALESCE(pr.metadata->>'minimumUnits','1')::integer))
      FILTER(WHERE pr.id IS NOT NULL),'[]') AS prices
    FROM stripe.products p LEFT JOIN stripe.prices pr ON pr.product=p.id AND pr.active=true AND pr.currency='usd'
    WHERE p.metadata->>'line'='iron_wholesale' AND p._account_id=$1
    GROUP BY p.id,p.name,p.description,p.images,p.active,p.metadata ORDER BY p.id`,[wholesaleStripeAccountId]);
  return [...drafts,...rows.map(r => {
    const m = r.metadata || {};
    return { id: r.id, storage:"stripe" as const, modelKey: m.modelKey || "", sku: m.sku || "", name: r.name || "", nameEs: m.nameEs || "",
      description: r.description || "", descriptionEs: m.descriptionEs || "", material: m.material || "",
      dimensions: m.dimensions || "", weightOz: Number(m.weightOz || 0), minutesPerUnit: Number(m.minutesPerUnit || 0),
      images: Array.from({length:8},(_,i)=>m[`image${i}`]).filter(Boolean).length
        ? Array.from({length:8},(_,i)=>m[`image${i}`]).filter(Boolean) : r.images || [],
      active: !!r.active && m.published === "true", technicalSheetId: m.technicalSheetId ? Number(m.technicalSheetId) : null,
      publicDownloadUrl: m.publicDownloadUrl || "", prices: r.prices.map((p: { amount: unknown }) => ({ ...p, amount: Number(p.amount) })) };
  })];
}
export function validateWholesaleConfig(c: WholesaleConfig) {
  if (!Number.isInteger(c.dailyMinutes) || c.dailyMinutes < 0 || c.dailyMinutes > 14400
    || !c.workdays.every(x => Number.isInteger(x) && x >= 0 && x <= 6)
    || !Number.isInteger(c.finishDays) || c.finishDays < 0 || c.finishDays > 365
    || !Number.isInteger(c.safetyDays) || c.safetyDays < 0 || c.safetyDays > 365
    || (c.taxBasisPoints !== null && (!Number.isInteger(c.taxBasisPoints) || c.taxBasisPoints < 0 || c.taxBasisPoints > 2500))
    || c.holidays.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(d)))
    || [c.pickupAddress,c.pickupHours,c.policyEn,c.policyEs].some(s => s.length > 4000))
    throw new Error("Revisa capacidad, calendario, impuestos y políticas");
}

export async function saveWholesaleVariant(v: WholesaleVariant) {
  const variants = await wholesaleCatalog();
  if (hasDuplicateTechnicalSheetLink(v, variants)) {
    throw new Error("Esta ficha técnica ya tiene una variante mayorista. Recarga la ficha y edita la variante vinculada.");
  }
  if(!v.name.trim()||!v.nameEs.trim())throw new Error("Indica el nombre del ornamento en inglés y español");
  if (!/^[\w.-]{1,60}$/.test(v.sku) || !/^[\w.-]{1,60}$/.test(v.modelKey)) throw new Error("Modelo y SKU son obligatorios, sin espacios");
  if (variants.some(x => x.sku.toLowerCase() === v.sku.toLowerCase() && x.id !== v.id)) throw new Error("Ese SKU ya existe");
  if (v.id && !variants.some(x => x.id === v.id)) throw new Error("Variante ajena a esta línea");
  if (v.active && variantProblems(v).length) throw new Error("Datos pendientes: " + variantProblems(v).join(", "));
  if (v.active && new Set(variants.filter(x => x.active && x.id !== v.id).map(x => x.modelKey).concat(v.modelKey)).size > 10)
    throw new Error("La primera fase admite un máximo de diez modelos activos");
  if ([v.nameEs,v.material,v.dimensions,v.publicDownloadUrl].some(x => x.length > 500)
    || v.name.length > 250 || v.description.length > 4000 || v.descriptionEs.length>4000 || v.images.length > 8
    || !Number.isFinite(v.weightOz) || v.weightOz < 0 || v.weightOz > 100000
    || !Number.isInteger(v.minutesPerUnit) || v.minutesPerUnit < 0 || v.minutesPerUnit > 100000)
    throw new Error("Revisa los límites de textos y datos físicos");
  if (v.publicDownloadUrl && (!/^\/(?:images\/|api\/storage\/public-objects\/)[\w./%()-]+$/.test(v.publicDownloadUrl)
    || v.publicDownloadUrl.includes(".."))) throw new Error("Solo se permiten archivos expresamente publicados en imágenes o almacenamiento público");
  if (v.images.some(url => !(url.startsWith("/images/") || url.startsWith("/api/storage/public-objects/") || url.startsWith("/api/storage/objects/public/site/") || /^https:\/\/[^@\s]+$/.test(url))))
    throw new Error("Utiliza imágenes públicas HTTPS o del catálogo");
  if (v.technicalSheetId) {
    const sheet = await pool.query("SELECT id FROM ornament_technical_sheets WHERE id=$1 AND is_active=true", [v.technicalSheetId]);
    if (!sheet.rowCount) throw new Error("Ficha técnica no disponible");
  }
  if (v.prices.length > 30) throw new Error("Máximo treinta precios por variante");
  const keys = new Set<string>();
  for (const p of v.prices) {
    if (!Number.isInteger(p.amount) || p.amount < 1 || p.amount > 99999999 ||
      !Number.isInteger(p.packUnits) || p.packUnits < 1 || p.packUnits > 10000 ||
      !Number.isInteger(p.minimumUnits) || p.minimumUnits < p.packUnits || p.minimumUnits > 100000 ||
      (p.packUnits > 1 && p.minimumUnits !== p.packUnits)) throw new Error("Precio inválido: céntimos enteros; los packs no acumulan tramos");
    const key = `${p.packUnits}:${p.minimumUnits}`;
    if (keys.has(key)) throw new Error("Tramo de precio duplicado");
    keys.add(key);
  }
  if(!v.id||v.id.startsWith("draft_"))return saveWholesaleDraft(v);
  const stripe = await getUncachableStripeClient();
  const existing = variants.find(x => x.id === v.id);
  const metadata = { line: "iron_wholesale", modelKey: v.modelKey, sku: v.sku,
    nameEs: v.nameEs, descriptionEs: v.descriptionEs, material: v.material, dimensions: v.dimensions,
    weightOz: String(v.weightOz), minutesPerUnit: String(v.minutesPerUnit), published: String(v.active),
    technicalSheetId: v.technicalSheetId ? String(v.technicalSheetId) : "", publicDownloadUrl: v.publicDownloadUrl };
  const params = { name: v.name || v.sku, description: v.description || "", metadata, active: true };
  // Public local paths are displayed by our site, not sent as invalid relative URLs to Stripe.
  const product = v.id ? await stripe.products.update(v.id, { ...params, images: v.images.filter(x => x.startsWith("https://")) })
    : await stripe.products.create({ ...params, images: v.images.filter(x => x.startsWith("https://")) }, { idempotencyKey: `wholesale-variant-${v.sku}` });
  // Local image paths are presentation attributes; keep each under Stripe's 500-character metadata limit.
  const imageMetadata = Object.fromEntries(Array.from({length:8},(_,i)=>[`image${i}`, v.images[i] || ""]));
  await stripe.products.update(product.id, { metadata: imageMetadata });
  const retained: string[] = [];
  for (const p of v.prices) {
    const old = existing?.prices.find(x => x.id === p.id);
    if (old && old.amount === p.amount && old.packUnits === p.packUnits && old.minimumUnits === p.minimumUnits) { retained.push(old.id); continue; }
    const price = await stripe.prices.create({ product: product.id, currency: "usd", unit_amount: p.amount,
      metadata: { packUnits: String(p.packUnits), minimumUnits: String(p.minimumUnits) } },
      { idempotencyKey: `wholesale-price-${product.id}-${p.amount}-${p.packUnits}-${p.minimumUnits}` });
    retained.push(price.id);
    if (!price.active) await stripe.prices.update(price.id, { active: true });
  }
  for (const old of existing?.prices || []) if (!retained.includes(old.id)) await stripe.prices.update(old.id, { active: false });
  const sync = await getStripeSync();
  await sync.syncSingleEntity(product.id);
  for (const id of [...retained, ...(existing?.prices || []).map(x=>x.id)]) await sync.syncSingleEntity(id);
  return product.id;
}
