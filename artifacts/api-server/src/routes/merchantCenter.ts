import { Router, type IRouter } from "express";
import { and, eq } from "drizzle-orm";
import {
  db,
  MERCHANT_CENTER_PICKUP_SLA_VALUES,
  productsTable,
  seoPagesTable,
  seoSettingsTable,
  type MerchantCenterPickupSla,
} from "@workspace/db";
import { publicProductSlug } from "../lib/seoSlug";

const router: IRouter = Router();
const DEFAULT_SITE_URL = "https://irontransformation.com";
const VALID_CONDITIONS = new Set(["new", "refurbished", "used"]);
const VALID_AVAILABILITIES = new Set(["in_stock", "out_of_stock", "preorder", "backorder"]);
const VALID_PICKUP_SLAS = new Set(MERCHANT_CENTER_PICKUP_SLA_VALUES);

type FeedProduct = {
  id: string;
  title: string;
  description: string;
  link: string;
  imageLink: string;
  additionalImageLinks: string[];
  pickupOnly: boolean;
  pickupSla?: MerchantCenterPickupSla;
  price: string;
  availability: string;
  condition: string;
  brand: string;
  identifierExists: boolean;
  gtin?: string;
  mpn?: string;
  googleProductCategory?: string;
  productType?: string;
};

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    "'": "&apos;",
    "\"": "&quot;",
  }[character] ?? character));
}

function normalizeSiteUrl(value: string | null | undefined): string {
  const candidate = value?.trim().replace(/\/+$/, "");
  if (!candidate || /yourdomain\.com|example\.com/i.test(candidate)) return DEFAULT_SITE_URL;
  try {
    const url = new URL(candidate);
    if (url.protocol === "http:" || url.protocol === "https:") return url.toString().replace(/\/+$/, "");
  } catch {
    // Use the known public domain when saved settings are not a valid URL.
  }
  return DEFAULT_SITE_URL;
}

function absoluteProductImage(value: string, siteUrl: string): string | null {
  const image = value.trim();
  if (!image) return null;
  try {
    const url = /^https?:\/\//i.test(image)
      ? new URL(image)
      : new URL(image.startsWith("objects/")
        ? `/api/storage/${image}`
        : image.startsWith("/")
          ? image
          : `/${image}`, `${siteUrl}/`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function validGtin(value: string): boolean {
  if (!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value)) return false;
  const digits = value.split("").map(Number);
  const checkDigit = digits.pop();
  let sum = 0;
  for (let index = digits.length - 1, distance = 0; index >= 0; index -= 1, distance += 1) {
    sum += digits[index] * (distance % 2 === 0 ? 3 : 1);
  }
  return (10 - (sum % 10)) % 10 === checkDigit;
}

function cleanText(value: string | null | undefined, maxLength: number): string {
  return Array.from((value ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim())
    .slice(0, maxLength)
    .join("");
}

function resolveCanonicalLink(
  savedCanonical: string | null | undefined,
  defaultLink: string,
  siteUrl: string,
): string | null {
  try {
    const canonical = new URL(savedCanonical?.trim() || defaultLink, `${siteUrl}/`);
    const siteOrigin = new URL(siteUrl).origin;
    if ((canonical.protocol !== "http:" && canonical.protocol !== "https:") || canonical.origin !== siteOrigin) {
      return null;
    }
    return canonical.toString();
  } catch {
    return null;
  }
}

function toFeedProduct(
  product: typeof productsTable.$inferSelect,
  seoPage: Pick<typeof seoPagesTable.$inferSelect, "canonical" | "robotsDirective"> | undefined,
  siteUrl: string,
): FeedProduct | null {
  if (!product.isShopItem || !product.isActive || product.isUpcoming) return null;
  if (seoPage?.robotsDirective?.trim().toLowerCase().startsWith("noindex")) return null;
  if (product.price == null || !Number.isFinite(product.price) || product.price <= 0) return null;
  if (product.inventoryQuantity == null || product.inventoryQuantity < 0) return null;

  const sku = product.sku?.trim() ?? "";
  const brand = product.brand?.trim() ?? "";
  const title = cleanText(product.name, 150);
  const description = cleanText(product.descriptionEn, 5000);
  const condition = product.condition?.trim().toLowerCase() ?? "";
  const availability = product.availability?.trim().toLowerCase() ?? "";
  if (!sku || sku.length > 50 || !brand || !title || !description) return null;
  if (!VALID_CONDITIONS.has(condition) || !VALID_AVAILABILITIES.has(availability)) return null;
  if (product.pickupSla && (!product.pickupOnly || !VALID_PICKUP_SLAS.has(product.pickupSla))) return null;

  const gtin = product.gtin?.trim() || "";
  const mpn = product.mpn?.trim() || "";
  if (product.identifierExists) {
    if ((!gtin && !mpn) || (gtin && !validGtin(gtin))) return null;
  } else if (gtin || mpn) {
    // Do not silently disagree with a saved "no identifiers" declaration.
    return null;
  }

  const imageLinks = (product.imageUrls ?? [])
    .map((image) => absoluteProductImage(image, siteUrl))
    .filter((image): image is string => Boolean(image));
  if (!imageLinks.length) return null;

  const productSlug = publicProductSlug(product);
  const defaultLink = new URL(`/catalog/${encodeURIComponent(productSlug)}`, `${siteUrl}/`).toString();
  const link = resolveCanonicalLink(seoPage?.canonical, defaultLink, siteUrl);
  if (!link) return null;

  let feedAvailability = availability;
  if (feedAvailability === "in_stock" && product.inventoryQuantity === 0) {
    feedAvailability = "out_of_stock";
  }

  return {
    id: sku,
    title,
    description,
    link,
    imageLink: imageLinks[0],
    additionalImageLinks: imageLinks.slice(1, 11),
    pickupOnly: product.pickupOnly,
    ...(product.pickupSla ? { pickupSla: product.pickupSla } : {}),
    price: `${product.price.toFixed(2)} USD`,
    availability: feedAvailability,
    condition,
    brand,
    identifierExists: product.identifierExists,
    ...(product.identifierExists && gtin ? { gtin } : {}),
    ...(product.identifierExists && mpn ? { mpn } : {}),
    ...(product.googleProductCategory?.trim()
      ? { googleProductCategory: product.googleProductCategory.trim() }
      : {}),
    ...(product.productType?.trim() ? { productType: product.productType.trim() } : {}),
  };
}

function renderItem(product: FeedProduct): string {
  const fields = [
    ["g:id", product.id],
    ["g:title", product.title],
    ["g:description", product.description],
    ["g:link", product.link],
    ["g:image_link", product.imageLink],
    ...product.additionalImageLinks.map((image) => ["g:additional_image_link", image]),
    ["g:availability", product.availability],
    ["g:price", product.price],
    ["g:condition", product.condition],
    ["g:brand", product.brand],
    ["g:identifier_exists", product.identifierExists ? "yes" : "no"],
    ...(product.gtin ? [["g:gtin", product.gtin]] : []),
    ...(product.mpn ? [["g:mpn", product.mpn]] : []),
    ["g:included_destination", product.pickupOnly ? "Free_local_listings" : "Free_listings"],
    ...(product.pickupSla ? [["g:pickup_sla", product.pickupSla]] : []),
    ...(product.googleProductCategory
      ? [["g:google_product_category", product.googleProductCategory]]
      : []),
    ...(product.productType ? [["g:product_type", product.productType]] : []),
  ];

  return `    <item>\n${fields
    .map(([tag, value]) => `      <${tag}>${escapeXml(value)}</${tag}>`)
    .join("\n")}\n    </item>`;
}

router.get("/merchant-center/feed.xml", async (_req, res): Promise<void> => {
  const [settings] = await db
    .select({
      siteUrl: seoSettingsTable.siteUrl,
      shopEnabled: seoSettingsTable.shopEnabled,
    })
    .from(seoSettingsTable)
    .limit(1);
  const siteUrl = normalizeSiteUrl(settings?.siteUrl);
  const products = settings?.shopEnabled === false
    ? []
    : await db
      .select()
      .from(productsTable)
      .where(and(
        eq(productsTable.isShopItem, true),
        eq(productsTable.isActive, true),
        eq(productsTable.isUpcoming, false),
      ));
  const seoRows = await db
    .select({
      slug: seoPagesTable.slug,
      canonical: seoPagesTable.canonical,
      robotsDirective: seoPagesTable.robotsDirective,
    })
    .from(seoPagesTable);
  const seoBySlug = new Map(seoRows.map((row) => [row.slug, row]));
  const feedProducts = products
    .map((product) => toFeedProduct(
      product,
      seoBySlug.get(`catalog/${publicProductSlug(product)}`),
      siteUrl,
    ))
    .filter((product): product is FeedProduct => Boolean(product));
  const itemsXml = feedProducts.map(renderItem).join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">\n  <channel>\n    <title>Iron Transformation Products</title>\n    <link>${escapeXml(siteUrl)}</link>\n    <description>Active Iron Transformation store products with current catalog details.</description>${itemsXml ? `\n${itemsXml}\n` : "\n"}  </channel>\n</rss>\n`;

  res.setHeader("Content-Type", "application/rss+xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.status(200).send(xml);
});

export default router;
