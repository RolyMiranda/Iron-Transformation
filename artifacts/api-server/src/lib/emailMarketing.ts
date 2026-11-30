import nodemailer from "nodemailer";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, desc, eq } from "drizzle-orm";
import { db, gateCatalogTable, productsTable, systemSettingsTable } from "@workspace/db";
import { ReplitConnectors } from "@replit/connectors-sdk";
import { buildQuoteNotificationRows, parseShowroomQuoteEmailDetails } from "./showroomQuoteEmail";

const BUSINESS_EMAIL = "sales@irontransformation.com";
const MICROSOFT_365_SMTP_HOST = "smtp.office365.com";
const LEGACY_GODADDY_SMTP_HOST = "smtpout.secureserver.net";

type EmailConfig = {
  provider: "resend" | "smtp";
  resendApiKey: string;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromName: string;
  fromAddress: string;
  replyTo?: string;
  domain?: string;
  businessAddress?: string;
  siteUrl?: string;
  testAcceptedAt?: string | null;
};

export type ResendDomainStatus = {
  status: "verified" | "pending" | "failed" | "not_found" | "unavailable" | "not_configured";
  domain: string | null;
  message: string;
};

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db.select({ value: systemSettingsTable.value })
    .from(systemSettingsTable)
    .where(eq(systemSettingsTable.key, key));
  return row?.value ?? null;
}

export async function getResendWebhookSecret(): Promise<string | null> {
  const configured = process.env.RESEND_WEBHOOK_SECRET?.trim();
  if (configured) return configured;
  const stored = await getSetting("email_resend_webhook_secret");
  return stored?.trim() || null;
}

export function verifyResendWebhookSignature(
  rawBody: Buffer,
  secret: string,
  svixId: string,
  svixTimestamp: string,
  svixSignature: string,
): boolean {
  const timestamp = Number(svixTimestamp);
  if (!Number.isFinite(timestamp) || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;
  const secretBytes = Buffer.from(secret.replace(/^whsec_/, ""), "base64");
  if (!secretBytes.length) return false;
  const signedContent = `${svixId}.${svixTimestamp}.${rawBody.toString("utf8")}`;
  const expected = createHmac("sha256", secretBytes).update(signedContent).digest("base64");
  return svixSignature.split(" ").some((candidate) => {
    const value = candidate.replace(/^v1,/, "");
    const expectedBuffer = Buffer.from(expected);
    const candidateBuffer = Buffer.from(value);
    return expectedBuffer.length === candidateBuffer.length && timingSafeEqual(expectedBuffer, candidateBuffer);
  });
}

export async function getEmailConfig(): Promise<EmailConfig> {
  const keys = [
    "email_provider", "email_resend_api_key",
    "email_smtp_host", "email_smtp_port", "email_smtp_secure", "email_smtp_user",
    "email_smtp_password", "email_from_name", "email_from_address", "email_reply_to", "email_domain",
    "email_business_address", "email_site_url",
    "shipping_origin_address", "shipping_origin_city", "shipping_origin_state", "shipping_origin_zip",
    "email_test_accepted_at", "email_smtp_confirmed_at",
  ];
  const values = Object.fromEntries(await Promise.all(keys.map(async (key) => [key, await getSetting(key)])));
  const provider = values.email_provider === "smtp" ? "smtp" : "resend";
  const defaultFromAddress = BUSINESS_EMAIL;
  // The business uses one public mailbox everywhere. Do not let an older
  // persisted sender setting silently reintroduce a retired address.
  const configuredFromAddress = BUSINESS_EMAIL;
  const configuredSenderDomain = configuredFromAddress.split("@")[1]?.trim().toLowerCase().replace(/\.$/, "");
  const configuredDomain = values.email_domain?.trim().toLowerCase().replace(/\.$/, "") || "";
  const invalidResendSender = provider === "resend" && (
    !configuredSenderDomain
    || !configuredFromAddress.includes("@")
    || PUBLIC_EMAIL_DOMAINS.has(configuredSenderDomain || "")
    || configuredDomain === "yourdomain.com"
    || (Boolean(configuredDomain) && Boolean(configuredSenderDomain) && configuredDomain !== configuredSenderDomain)
  );
  const fromAddress = invalidResendSender ? defaultFromAddress : configuredFromAddress;
  const senderDomain = fromAddress.split("@")[1]?.trim().toLowerCase().replace(/\.$/, "");
  const domain = configuredDomain && configuredDomain !== "yourdomain.com" && configuredDomain === senderDomain
    ? configuredDomain
    : senderDomain;
  const storedBusinessAddress = values.email_business_address?.trim();
  const shippingAddressParts = [
    values.shipping_origin_address?.trim(),
    values.shipping_origin_city?.trim(),
    values.shipping_origin_state?.trim(),
    values.shipping_origin_zip?.trim(),
  ].filter(Boolean);
  const inferredBusinessAddress = storedBusinessAddress || (
    shippingAddressParts.length === 4 ? shippingAddressParts.join(", ") : undefined
  );
  const storedHost = values.email_smtp_host?.trim() || "";
  const useMicrosoft365Defaults = provider === "smtp" && (
    !storedHost || storedHost.toLowerCase() === LEGACY_GODADDY_SMTP_HOST
  );
  return {
    provider,
    resendApiKey: values.email_resend_api_key ?? "",
    host: useMicrosoft365Defaults ? MICROSOFT_365_SMTP_HOST : storedHost,
    port: useMicrosoft365Defaults ? 587 : Number(values.email_smtp_port ?? 587),
    secure: useMicrosoft365Defaults ? false : values.email_smtp_secure === "true",
    user: values.email_smtp_user ?? "",
    password: values.email_smtp_password ?? "",
    // Quote notifications must remain operational even when the admin panel
    // has not yet persisted sender settings in the current database.
    fromName: values.email_from_name || "Iron Transformation",
    fromAddress,
    replyTo: BUSINESS_EMAIL,
    // Older installations may have the verified sender saved without the
    // newer email_domain setting. Resend verifies the sender's domain, so use
    // that domain for the live check instead of reporting a false
    // "not configured" state until the admin saves the form again.
    domain: domain || undefined,
    // Marketing needs a real postal address. Reuse the shipping origin when
    // the admin has already supplied a complete address instead of asking for
    // the same information a second time.
    businessAddress: inferredBusinessAddress,
    siteUrl: values.email_site_url?.trim() || "https://irontransformation.com",
    testAcceptedAt: values.email_test_accepted_at || values.email_smtp_confirmed_at,
  };
}

export async function getConfiguredSiteUrl(): Promise<string> {
  const config = await getEmailConfig();
  return (config.siteUrl || "https://irontransformation.com").replace(/\/+$/, "");
}

const PUBLIC_EMAIL_DOMAINS = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com",
  "aol.com", "icloud.com", "live.com", "msn.com", "proton.me", "protonmail.com",
]);

export function getEmailConfigIssue(config: EmailConfig): string | null {
  if (config.provider === "resend") {
    if (!config.fromName || !config.fromAddress) return "Agrega el nombre y la dirección del remitente.";
    const senderDomain = config.fromAddress.split("@")[1]?.trim().toLowerCase();
    if (!senderDomain) return "Usa una dirección de correo válida para el remitente.";
    if (PUBLIC_EMAIL_DOMAINS.has(senderDomain)) {
      return `Resend requiere una dirección de remitente de tu dominio verificado, no ${senderDomain}.`;
    }
    if (config.domain?.trim() && config.domain.trim().toLowerCase() !== senderDomain) {
      return `El dominio del remitente (${senderDomain}) debe coincidir con el dominio autenticado (${config.domain.trim().toLowerCase()}).`;
    }
    return null;
  }
  if (!config.host || config.port <= 0 || !config.user || !config.password || !config.fromName || !config.fromAddress) {
    return "Completa el servidor SMTP, las credenciales, el nombre y la dirección del remitente.";
  }
  return null;
}

export function emailConfigReady(config: EmailConfig): boolean {
  return getEmailConfigIssue(config) === null;
}

export function getResendAuthSource(): "project_secret" | "replit_connector" {
  return process.env.RESEND_API_KEY?.trim() ? "project_secret" : "replit_connector";
}

type ResendRequestInit = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
};

async function resendRequest(path: string, init: ResendRequestInit = {}): Promise<Response> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return new ReplitConnectors().proxy("resend", path, init);
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${apiKey}`);
  return fetch(`https://api.resend.com${path}`, {
    ...init,
    headers,
  });
}

export async function getResendDomainStatus(domain?: string): Promise<ResendDomainStatus> {
  const normalizedDomain = domain?.trim().toLowerCase().replace(/\.$/, "") || "";
  if (!normalizedDomain) {
    return { status: "not_configured", domain: null, message: "Configura el dominio que aparece verificado en Resend." };
  }

  try {
    const response = await resendRequest("/domains", {
      method: "GET",
      headers: { "Content-Type": "application/json" },
    });
    const payload = await response.json().catch(() => ({})) as {
      data?: Array<{ name?: string; status?: string }>;
      name?: string;
      message?: string;
    };
    if (!response.ok) {
      if (response.status === 401 && (payload.name === "restricted_api_key" || payload.message?.toLowerCase().includes("only send emails"))) {
        return {
          status: "unavailable",
          domain: normalizedDomain,
          message: "La conexión de Resend solo permite enviar correos y no puede consultar la lista de dominios. El dominio se confirmará mediante una prueba real de envío.",
        };
      }
      return { status: "unavailable", domain: normalizedDomain, message: "No se pudo consultar el estado del dominio en la cuenta conectada de Resend." };
    }

    const match = (payload.data ?? []).find((candidate) =>
      candidate.name?.trim().toLowerCase().replace(/\.$/, "") === normalizedDomain,
    );
    if (!match) {
      return { status: "not_found", domain: normalizedDomain, message: `Resend no muestra ${normalizedDomain} en la cuenta conectada.` };
    }

    const providerStatus = match.status?.trim().toLowerCase();
    if (providerStatus === "verified") {
      return { status: "verified", domain: normalizedDomain, message: `${normalizedDomain} is verified in Resend.` };
    }
    if (providerStatus === "failed") {
      return { status: "failed", domain: normalizedDomain, message: `Resend informa que la verificación DNS falló para ${normalizedDomain}.` };
    }
    return { status: "pending", domain: normalizedDomain, message: `Resend todavía tiene pendiente la verificación DNS de ${normalizedDomain}.` };
  } catch {
    return { status: "unavailable", domain: normalizedDomain, message: "No se pudo conectar con la cuenta de Resend para consultar el dominio." };
  }
}

export function createEmailTransport(config: EmailConfig) {
  if (!emailConfigReady(config)) throw new Error("Complete SMTP and sender configuration before sending email.");
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: { user: config.user, pass: config.password },
  });
}

export function getUnsubscribeToken(email: string): string {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "iron-transformation-email")
    .update(email.trim().toLowerCase())
    .digest("hex");
}

export function getEmailOpenToken(campaignId: number, contactId: number): string {
  return createHmac("sha256", process.env.SESSION_SECRET ?? "iron-transformation-email")
    .update(`campaign:${campaignId}:contact:${contactId}`)
    .digest("hex");
}

export async function verifyEmailTransport(): Promise<{ ok: true; message: string }> {
  const config = await getEmailConfig();
  const transporter = createEmailTransport(config);
  await transporter.verify();
  return { ok: true, message: "SMTP connection verified. Campaign sending remains subject to consent controls." };
}

export async function sendMarketingEmail(input: {
  to: string;
  recipientName?: string | null;
  subject: string;
  html: string;
  text?: string | null;
  idempotencyKey?: string;
}) {
  const config = await getEmailConfig();
  if (config.provider === "resend") {
    if (!emailConfigReady(config)) throw new Error("Configura una dirección de remitente de Resend verificada antes de enviar.");
    const response = await resendRequest("/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(input.idempotencyKey ? { "Idempotency-Key": input.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: `${config.fromName} <${config.fromAddress}>`,
        to: [input.to],
        reply_to: config.replyTo || undefined,
        subject: input.subject,
        html: input.html,
        text: input.text || undefined,
      }),
    });
    const payload = await response.json().catch(() => ({})) as { id?: string; message?: string; name?: string };
    if (!response.ok || !payload.id) {
      if (response.status === 401) {
        throw new Error("Resend rechazó la API key conectada (401). Actualiza o repara la conexión de Resend en Replit; no es un problema del destinatario ni del DNS.");
      }
      throw new Error(payload.message || payload.name || `Resend connector request failed (${response.status}).`);
    }
    return { messageId: payload.id };
  }
  const transporter = createEmailTransport(config);
  const info = await transporter.sendMail({
    from: `"${config.fromName}" <${config.fromAddress}>`,
    to: input.recipientName ? `"${input.recipientName}" <${input.to}>` : input.to,
    replyTo: config.replyTo || undefined,
    subject: input.subject,
    html: input.html,
    text: input.text || undefined,
  });
  return { messageId: info.messageId };
}

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

type QuoteEmailImage = {
  url: string;
  alt: string;
};

type QuoteEmailSuggestion = {
  name: string;
  eyebrow: string;
  description?: string | null;
  imageUrl?: string | null;
  href: string;
};

type SelectedGateEmailData = QuoteEmailSuggestion & {
  code: string;
  images: QuoteEmailImage[];
};

type QuoteEmailContext = {
  selectedGate: SelectedGateEmailData | null;
  suggestions: QuoteEmailSuggestion[];
};

function siteAssetUrl(siteUrl: string, value: string): string {
  const cleaned = value.trim();
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  const relativePath = cleaned.replace(/^\/+/, "");
  const path = relativePath.startsWith("objects/")
    ? `/api/storage/${relativePath}`
    : `/${relativePath}`;
  return `${siteUrl.replace(/\/+$/, "")}${path}`;
}

function quoteEmailImages(siteUrl: string, values: unknown[], alt: string): QuoteEmailImage[] {
  return values
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => ({ url: siteAssetUrl(siteUrl, value.trim()), alt }))
    .filter((image, index, images) => images.findIndex((candidate) => candidate.url === image.url) === index);
}

function serviceSuggestions(siteUrl: string): QuoteEmailSuggestion[] {
  return [
    {
      name: "Custom iron gates",
      eyebrow: "Explore the gate collection",
      description: "Measured driveway, pedestrian, and garden entrances.",
      imageUrl: siteAssetUrl(siteUrl, "/images/gate-hero-verified.jpg"),
      href: `${siteUrl.replace(/\/+$/, "")}/gates/portfolio`,
    },
    {
      name: "Iron railings",
      eyebrow: "Complete the property",
      description: "Railings for stairs, porches, balconies, and terraces.",
      imageUrl: siteAssetUrl(siteUrl, "/images/railing-exterior-aluminum.jpg"),
      href: `${siteUrl.replace(/\/+$/, "")}/railings/portfolio`,
    },
    {
      name: "Custom iron doors",
      eyebrow: "Another studio direction",
      description: "Entry doors designed around the opening and architecture.",
      imageUrl: siteAssetUrl(siteUrl, "/images/door-hero-verified.jpg"),
      href: `${siteUrl.replace(/\/+$/, "")}/iron-doors`,
    },
  ];
}

async function loadQuoteEmailContext(input: {
  gateCatalogCode?: string | null;
  gateCatalogName?: string | null;
  gateCatalogImageUrls?: string[] | null;
}, config: EmailConfig): Promise<QuoteEmailContext> {
  const siteUrl = (config.siteUrl || "https://irontransformation.com").replace(/\/+$/, "");
  try {
    const [selectedRows, gateRows, productRows] = await Promise.all([
      input.gateCatalogCode
        ? db.select().from(gateCatalogTable).where(eq(gateCatalogTable.code, input.gateCatalogCode.trim())).limit(1)
        : Promise.resolve([]),
      db.select().from(gateCatalogTable)
        .where(eq(gateCatalogTable.isActive, true))
        .orderBy(desc(gateCatalogTable.isFeatured), asc(gateCatalogTable.sortOrder), asc(gateCatalogTable.id))
        .limit(4),
      db.select().from(productsTable)
        .where(and(eq(productsTable.isActive, true), eq(productsTable.isShopItem, true)))
        .orderBy(desc(productsTable.isFeatured), asc(productsTable.id))
        .limit(3),
    ]);
    const selectedRow = selectedRows[0];
    const selectedCode = selectedRow?.code || input.gateCatalogCode?.trim() || "";
    const selectedName = selectedRow?.nameEn || selectedRow?.name || input.gateCatalogName?.trim() || "";
    const selectedImages = selectedRow
      ? quoteEmailImages(siteUrl, [
          selectedRow.imageUrl,
          ...selectedRow.detailImageUrls,
          ...selectedRow.developmentImageUrls,
        ], selectedName || "Selected gate design").slice(0, 4)
      : quoteEmailImages(siteUrl, input.gateCatalogImageUrls ?? [], selectedName || "Selected gate design").slice(0, 4);
    const selectedGate = selectedCode && selectedName
      ? {
          name: selectedName,
          eyebrow: "Selected gate design",
          description: selectedRow?.descriptionEn || selectedRow?.descriptionEs || null,
          imageUrl: selectedImages[0]?.url || null,
          href: selectedRow?.slug
            ? `${siteUrl}/gates/catalog/${encodeURIComponent(selectedRow.slug)}`
            : `${siteUrl}/gates/portfolio`,
          code: selectedCode,
          images: selectedImages,
        }
      : null;
    const suggestedGates: QuoteEmailSuggestion[] = gateRows
      .filter((gate) => gate.code !== selectedCode)
      .slice(0, 2)
      .map((gate) => ({
        name: gate.nameEn || gate.name,
        eyebrow: "More gate designs",
        description: gate.descriptionEn || gate.descriptionEs || null,
        imageUrl: siteAssetUrl(siteUrl, gate.imageUrl),
        href: `${siteUrl}/gates/catalog/${encodeURIComponent(gate.slug)}`,
      }));
    const suggestedProducts: QuoteEmailSuggestion[] = productRows.slice(0, 2).map((product) => ({
      name: product.name,
      eyebrow: "From the Iron Transformation shop",
      description: product.descriptionEn || product.descriptionEs || product.description || null,
      imageUrl: product.imageUrls?.[0] ? siteAssetUrl(siteUrl, product.imageUrls[0]) : null,
      href: product.slug ? `${siteUrl}/catalog/${encodeURIComponent(product.slug)}` : `${siteUrl}/catalog`,
    }));
    return {
      selectedGate,
      suggestions: [...suggestedGates, ...suggestedProducts, ...serviceSuggestions(siteUrl)].slice(0, 3),
    };
  } catch {
    return {
      selectedGate: input.gateCatalogCode && input.gateCatalogName
        ? {
            name: input.gateCatalogName,
            eyebrow: "Selected gate design",
            description: null,
            imageUrl: null,
            href: `${siteUrl}/gates/portfolio`,
            code: input.gateCatalogCode,
            images: quoteEmailImages(siteUrl, input.gateCatalogImageUrls ?? [], input.gateCatalogName),
          }
        : null,
      suggestions: serviceSuggestions(siteUrl),
    };
  }
}

function renderEmailShell(config: EmailConfig, title: string, content: string): string {
  const siteUrl = (config.siteUrl || "https://irontransformation.com").replace(/\/+$/, "");
  const logoUrl = `${siteUrl}/logo.png`;
  return `<!doctype html>
    <html lang="en">
      <head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
      <body style="margin:0;background:#f2eee6;color:#292a26;font-family:Arial,Helvetica,sans-serif">
        <div style="width:100%;background:#f2eee6;padding:28px 12px">
          <div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #ded7ca">
            <div style="padding:24px 30px;border-bottom:1px solid #ded7ca;background:#fbfaf7">
              <a href="${escapeHtml(siteUrl)}" style="display:inline-block;text-decoration:none">
                <img src="${escapeHtml(logoUrl)}" alt="Iron Transformation" width="176" style="display:block;width:176px;max-width:100%;height:auto">
              </a>
            </div>
            <div style="padding:32px 30px">${content}</div>
            <div style="padding:20px 30px;border-top:1px solid #ded7ca;color:#756f67;font-size:11px;line-height:1.6">
              <strong style="color:#292a26">Iron Transformation</strong><br>
              Measured, fabricated, finished, and installed in Florida.<br>
              <a href="${escapeHtml(siteUrl)}" style="color:#9b7040;text-decoration:none">${escapeHtml(siteUrl.replace(/^https?:\/\//, ""))}</a>
            </div>
          </div>
        </div>
      </body>
    </html>`;
}

function renderQuoteEmailRows(rows: ReadonlyArray<readonly [string, unknown]>): string {
  return rows
    .map(([label, value]) => `<tr><td style="padding:10px 0;border-bottom:1px solid #ebe6dd;color:#756f67;font-size:12px;width:38%">${escapeHtml(label)}</td><td style="padding:10px 0;border-bottom:1px solid #ebe6dd;font-size:14px">${escapeHtml(value)}</td></tr>`)
    .join("");
}

function formatQuoteFinish(finish?: string | null, finishColorHex?: string | null, fallback = "To be confirmed"): string {
  const label = finish?.trim() || fallback;
  const hex = typeof finishColorHex === "string" && /^#[0-9a-f]{6}$/i.test(finishColorHex)
    ? finishColorHex.toUpperCase()
    : null;
  return hex ? `${label} (${hex})` : label;
}

function renderEmailImages(images: QuoteEmailImage[], columns = 3): string {
  if (!images.length) return "";
  const cells = images.slice(0, 4).map((image) => `<td style="width:${Math.round(100 / columns)}%;padding:0 6px 0 0;vertical-align:top"><img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt)}" width="180" style="display:block;width:100%;max-width:180px;height:120px;object-fit:cover;border:1px solid #ded7ca"></td>`);
  return `<table role="presentation" style="width:100%;border-collapse:collapse"><tr>${cells.join("")}</tr></table>`;
}

function renderSelectedGateBlock(selectedGate: SelectedGateEmailData): string {
  return `<div style="margin:26px 0;padding:20px;background:#f7f3ec;border:1px solid #ded7ca">
    <p style="margin:0;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">${escapeHtml(selectedGate.eyebrow)}</p>
    <h2 style="margin:8px 0 4px;font-family:Georgia,serif;font-size:23px;font-weight:normal;color:#292a26">${escapeHtml(selectedGate.name)}</h2>
    <p style="margin:0 0 14px;color:#756f67;font-size:12px">Catalog code: <strong style="color:#292a26">${escapeHtml(selectedGate.code)}</strong></p>
    ${selectedGate.description ? `<p style="margin:0 0 16px;color:#756f67;font-size:13px;line-height:1.6">${escapeHtml(selectedGate.description)}</p>` : ""}
    ${renderEmailImages(selectedGate.images)}
    <p style="margin:16px 0 0"><a href="${escapeHtml(selectedGate.href)}" style="color:#9b7040;font-size:12px;font-weight:bold;text-decoration:none">View this design online →</a></p>
  </div>`;
}

function renderSelectedModelNotificationBlock(name: string, images: QuoteEmailImage[]): string {
  const image = images[0];
  return `<div style="margin:22px 0;padding:18px;background:#f7f3ec;border:1px solid #ded7ca">
    <p style="margin:0 0 8px;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Selected model</p>
    <h2 style="margin:0 0 14px;font-size:19px;color:#292a26">${escapeHtml(name)}</h2>
    ${image ? `<img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt)}" width="280" style="display:block;width:100%;max-width:280px;height:auto;max-height:240px;object-fit:contain;border:1px solid #ded7ca;background:#fff">` : ""}
  </div>`;
}

function renderShowroomModels(models: ReturnType<typeof parseShowroomQuoteEmailDetails>["models"], siteUrl: string): string {
  if (!models.length) return "";
  const cards = models.map((model, index) => {
    const image = model.imageUrl
      ? quoteEmailImages(siteUrl, [model.imageUrl], model.name)[0]
      : null;
    return `<div style="margin:16px 0;padding:16px;background:#f7f3ec;border:1px solid #ded7ca">
      <p style="margin:0 0 7px;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Model ${index + 1}</p>
      <h2 style="margin:0 0 8px;font-size:19px;color:#292a26">${escapeHtml(model.name)}</h2>
      ${model.quantity > 1 ? `<p style="margin:0 0 12px;color:#756f67;font-size:13px">Quantity: ${model.quantity}</p>` : ""}
      ${image ? `<img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.alt)}" width="280" style="display:block;width:100%;max-width:280px;height:auto;max-height:240px;object-fit:contain;border:1px solid #ded7ca;background:#fff">` : ""}
    </div>`;
  }).join("");
  return `<div style="margin-top:22px"><p style="margin:0 0 10px;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Selected showroom models</p>${cards}</div>`;
}

function renderSuggestionBlock(suggestions: QuoteEmailSuggestion[]): string {
  if (!suggestions.length) return "";
  const cells = suggestions.map((suggestion) => `<td style="width:33.33%;padding:0 6px 0 0;vertical-align:top">
    <a href="${escapeHtml(suggestion.href)}" style="color:#292a26;text-decoration:none">
      ${suggestion.imageUrl ? `<img src="${escapeHtml(suggestion.imageUrl)}" alt="${escapeHtml(suggestion.name)}" width="190" style="display:block;width:100%;max-width:190px;height:110px;object-fit:cover;border:1px solid #ded7ca">` : ""}
      <p style="margin:10px 0 4px;color:#9b7040;font-size:9px;font-weight:bold;letter-spacing:1.4px;text-transform:uppercase">${escapeHtml(suggestion.eyebrow)}</p>
      <p style="margin:0;font-family:Georgia,serif;font-size:16px;line-height:1.2">${escapeHtml(suggestion.name)}</p>
      ${suggestion.description ? `<p style="margin:6px 0 0;color:#756f67;font-size:11px;line-height:1.45">${escapeHtml(suggestion.description)}</p>` : ""}
    </a>
  </td>`).join("");
  return `<div style="margin:28px 0 0;padding-top:22px;border-top:1px solid #ded7ca">
    <p style="margin:0 0 14px;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">You may also like</p>
    <table role="presentation" style="width:100%;border-collapse:collapse"><tr>${cells}</tr></table>
  </div>`;
}

function renderImageLinks(images: string[], siteUrl: string, label: string): string {
  const normalized = quoteEmailImages(siteUrl, images, label);
  if (!normalized.length) return "";
  return `<div style="margin-top:20px"><p style="margin:0 0 12px;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">${escapeHtml(label)}</p>${renderEmailImages(normalized)}</div>`;
}

/**
 * Sends an internal notification for a newly submitted quote.
 *
 * This is transactional/admin email, not a marketing campaign: it intentionally
 * does not inspect or require marketing consent from the person requesting a quote.
 */
export async function sendQuoteNotificationEmail(input: {
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  siteAddress?: string | null;
  city?: string | null;
  siteState?: string | null;
  zipCode?: string | null;
  projectType: string;
  style?: string | null;
  material?: string | null;
  finish?: string | null;
  finishColorHex?: string | null;
  width?: number | null;
  height?: number | null;
  sections?: number | null;
  notes?: string | null;
  contactPreference: string;
  fulfillmentOption?: string | null;
  serviceZone?: string | null;
  travelMiles?: number | null;
  travelMinutes?: number | null;
  plannedVisits?: number | null;
  travelCharge?: number | null;
  pageSource?: string | null;
  imageUrls?: string[] | null;
  gateCatalogCode?: string | null;
  gateCatalogName?: string | null;
  gateCatalogImageUrls?: string[] | null;
  quoteId?: number | null;
  orderNumber?: string | null;
  createdAt?: Date | string;
  idempotencyKey?: string;
}) {
  const config = await getEmailConfig();
  const emailContext = await loadQuoteEmailContext(input, config);
  const isShowroom = input.pageSource === "virtual-showroom";
  const showroomDetails = isShowroom ? parseShowroomQuoteEmailDetails(input.notes) : null;
  const location = [input.siteAddress, input.city, input.siteState, input.zipCode]
    .map((value) => value?.trim())
    .filter((value): value is string => Boolean(value))
    .join(", ");
  const createdAt = input.createdAt
    ? new Date(input.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  const imageUrls = input.imageUrls?.filter(Boolean) ?? [];
  const finish = input.finish?.trim()
    ? formatQuoteFinish(input.finish, input.finishColorHex, "")
    : input.finishColorHex?.trim() ? `Color ${input.finishColorHex.trim()}` : "";
  const dimensions = input.width && input.height
    ? `${input.width} ft × ${input.height} ft${input.sections && input.sections > 1 ? ` (${input.sections} sections)` : ""}`
    : "";
  const rows = buildQuoteNotificationRows({
    quoteId: input.quoteId,
    orderNumber: input.orderNumber,
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    location,
    isShowroom,
    showroomCategory: showroomDetails?.category,
    showroomModelCount: showroomDetails?.models.length ?? 0,
    projectType: input.projectType,
    style: input.style,
    material: input.material,
    finish,
    dimensions,
    submittedAt: createdAt,
  });

  const siteUrl = config.siteUrl || "https://irontransformation.com";
  const showroomModelsBlock = showroomDetails
    ? renderShowroomModels(showroomDetails.models, siteUrl)
    : "";
  const legacySelectedModelBlock = !isShowroom && emailContext.selectedGate
    ? renderSelectedModelNotificationBlock(
        emailContext.selectedGate.name,
        emailContext.selectedGate.images.slice(0, 1),
      )
    : "";
  const customerNotes = isShowroom
    ? showroomDetails?.customerNotes
    : input.notes?.trim() || null;
  const notesBlock = customerNotes
    ? `<div style="margin-top:22px"><p style="margin:0 0 10px;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Customer notes</p><p style="white-space:pre-wrap;margin:0;padding:14px;background:#fbfaf7;border:1px solid #ebe6dd;font-size:13px;line-height:1.6">${escapeHtml(customerNotes)}</p></div>`
    : "";
  const subjectModelNames = showroomDetails?.models.map((model) => model.name).slice(0, 2) ?? [];
  const subjectDetail = subjectModelNames.join(", ") ||
    showroomDetails?.category ||
    emailContext.selectedGate?.name ||
    (!isShowroom ? input.projectType.trim() : "");
  const subject = [
    isShowroom ? "New showroom quote request" : "New quote request",
    subjectDetail,
    input.customerName.trim(),
  ].filter(Boolean).join(" · ").slice(0, 220);
  const heading = isShowroom ? "New showroom quote request" : "New quote request";
  const html = renderEmailShell(config, heading, `
    <p style="margin:0;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">${escapeHtml(heading)}</p>
    <h1 style="margin:8px 0 6px;font-family:Georgia,serif;font-size:30px;font-weight:normal">A new quote request is ready.</h1>
    <p style="margin:0 0 24px;color:#756f67;font-size:13px">Submitted ${escapeHtml(createdAt)} through Iron Transformation.</p>
    <table style="border-collapse:collapse;width:100%">${renderQuoteEmailRows(rows)}</table>
    ${showroomModelsBlock}
    ${legacySelectedModelBlock}
    ${notesBlock}
    ${renderImageLinks(imageUrls, siteUrl, "Customer photos")}
  `);
  const modelText = showroomDetails?.models.map((model) => [
    `Model: ${model.name}${model.quantity > 1 ? ` (quantity ${model.quantity})` : ""}`,
    model.imageUrl ? `Model photo: ${siteAssetUrl(siteUrl, model.imageUrl)}` : "",
  ].filter(Boolean).join("\n")) ?? [];
  const text = [
    heading,
    ...rows.map(([label, value]) => `${label}: ${value}`),
    ...modelText,
    !showroomDetails?.models.length && showroomDetails?.category ? `Product or category: ${showroomDetails.category}` : "",
    customerNotes ? `Customer notes: ${customerNotes}` : "",
    imageUrls.length ? `Customer photos:\n${imageUrls.join("\n")}` : "",
    !isShowroom && emailContext.selectedGate
      ? `Model: ${emailContext.selectedGate.name}\nModel photo: ${emailContext.selectedGate.images[0]?.url ?? ""}`
      : "",
  ].filter(Boolean).join("\n");
  const result = await sendMarketingEmail({
    to: BUSINESS_EMAIL,
    subject,
    html,
    text,
    idempotencyKey: input.idempotencyKey,
  });
  return { ...result, subject, text };
}

/**
 * Sends an internal transactional email when a welder submits an application.
 * This does not subscribe the applicant to marketing communications.
 */
export async function sendWelderApplicationNotificationEmail(input: {
  applicationId: number;
  name: string;
  email: string;
  phone: string;
  city: string;
  yearsExperience: number;
  migExperience: boolean;
  electrostaticExperience: boolean;
  gatesAndRailingsExperience: boolean;
  availability: string;
  message?: string | null;
  createdAt?: Date | string;
}) {
  const config = await getEmailConfig();
  const createdAt = input.createdAt
    ? new Date(input.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  const adminUrl = `${(config.siteUrl || "https://irontransformation.com").replace(/\/+$/, "")}/admin/hiring`;
  const yesNo = (value: boolean) => value ? "Yes / Sí" : "No";
  const rows: Array<[string, string | number]> = [
    ["Name / Nombre", input.name],
    ["Email", input.email],
    ["Phone / Teléfono", input.phone],
    ["City / Ciudad", input.city],
    ["Years of experience / Años", input.yearsExperience],
    ["MIG welding / Soldadura MIG", yesNo(input.migExperience)],
    ["Electrostatic finish / Acabado electrostático", yesNo(input.electrostaticExperience)],
    ["Gates and railings / Portones y rejas", yesNo(input.gatesAndRailingsExperience)],
    ["Availability / Disponibilidad", input.availability],
    ["Submitted / Enviada", createdAt],
  ];
  const htmlRows = rows
    .map(([label, value]) => `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e0d8;color:#756f65;font-size:12px">${escapeHtml(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #e5e0d8;font-size:14px">${escapeHtml(value)}</td></tr>`)
    .join("");
  const subject = `New welder application · ${input.name} · ${input.city}`;
  const html = `
    <div style="font-family:Arial,sans-serif;color:#272822;max-width:680px">
      <h1 style="font-size:22px;margin:0 0 6px">New welder application</h1>
      <p style="margin:0 0 20px;color:#756f65">Nueva solicitud de empleo · Iron Transformation</p>
      <table style="border-collapse:collapse;width:100%;background:#faf8f4">${htmlRows}</table>
      <h2 style="font-size:15px;margin:24px 0 8px">Message / Mensaje</h2>
      <p style="white-space:pre-wrap;background:#faf8f4;border:1px solid #e5e0d8;padding:12px">${escapeHtml(input.message || "No additional message / Sin mensaje adicional")}</p>
      <p style="margin:24px 0 0"><a href="${escapeHtml(adminUrl)}" style="display:inline-block;background:#272822;color:#ffffff;padding:12px 18px;text-decoration:none;font-size:13px;font-weight:bold">Review in admin / Revisar en admin</a></p>
    </div>
  `;
  const text = [
    "New welder application / Nueva solicitud de empleo",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    `Message / Mensaje: ${input.message || "No additional message / Sin mensaje adicional"}`,
    `Review in admin / Revisar en admin: ${adminUrl}`,
  ].join("\n");
  const result = await sendMarketingEmail({
    to: BUSINESS_EMAIL,
    subject,
    html,
    text,
    idempotencyKey: `welder-application-${input.applicationId}`,
  });
  return { ...result, subject, text };
}

/**
 * Sends a confirmation directly to the customer who submitted a quote.
 *
 * This is transactional email: it confirms receipt of the request and does
 * not depend on marketing consent or subscribe the customer to a campaign.
 */
export async function sendQuoteConfirmationEmail(input: {
  customerName: string;
  customerEmail: string;
  customerPhone?: string | null;
  siteAddress?: string | null;
  city?: string | null;
  siteState?: string | null;
  zipCode?: string | null;
  projectType: string;
  style?: string | null;
  material?: string | null;
  finish?: string | null;
  finishColorHex?: string | null;
  width?: number | null;
  height?: number | null;
  sections?: number | null;
  gateCatalogCode?: string | null;
  gateCatalogName?: string | null;
  gateCatalogImageUrls?: string[] | null;
  quoteId?: number | null;
  orderNumber?: string | null;
  notes?: string | null;
  contactPreference: string;
  fulfillmentOption?: string | null;
  serviceZone?: string | null;
  travelMiles?: number | null;
  travelMinutes?: number | null;
  plannedVisits?: number | null;
  travelCharge?: number | null;
  appointmentFollowUp?: boolean;
  createdAt?: Date | string;
  idempotencyKey?: string;
}) {
  const config = await getEmailConfig();
  const emailContext = await loadQuoteEmailContext(input, config);
  const firstName = input.customerName.trim().split(/\s+/)[0] || "there";
  const location = [input.siteAddress, input.city, input.siteState, input.zipCode].filter(Boolean).join(", ") || "To be confirmed";
  const dimensions = input.width != null && input.height != null
    ? `${input.width} ft × ${input.height} ft${input.sections != null ? ` (${input.sections} sections)` : ""}`
    : "To be confirmed during the site review";
  const submittedAt = input.createdAt
    ? new Date(input.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  const rows: Array<[string, string | number]> = [
    ["Project type", input.projectType],
    ["Style", input.style || "To be confirmed"],
    ["Material", input.material || "To be confirmed"],
    ["Finish", formatQuoteFinish(input.finish, input.finishColorHex)],
    ["Dimensions", dimensions],
    ["Location", location],
    ["Fulfillment", input.fulfillmentOption === "fabrication_pickup" ? "Fabrication and workshop pickup" : input.fulfillmentOption === "fabrication_delivery" ? "Fabrication and delivery" : input.fulfillmentOption === "installation" ? "Measurement and installation" : "To be confirmed"],
    ["Service area", input.serviceZone === "local" ? "Local area" : input.serviceZone === "extended" ? "Outside local area" : "To confirm"],
    ["Road distance", input.travelMiles != null ? `${input.travelMiles} mi` : "To confirm"],
    ["Road time", input.travelMinutes != null ? `${input.travelMinutes} min` : "To confirm"],
    ["Planned visits", input.plannedVisits ?? "To confirm"],
    ["Travel", input.serviceZone === "extended" ? "Included in final price" : input.serviceZone === "local" ? "No travel charge" : "To confirm"],
    ["Preferred contact", input.contactPreference],
    ["Submitted", submittedAt],
  ];
  const notes = input.notes?.trim() || "No additional notes.";
  const appointmentFollowUpHtml = input.appointmentFollowUp
    ? `<div style="margin:20px 0;padding:16px;background:#fbfaf7;border:1px solid #ebe6dd;color:#756f67;font-size:13px;line-height:1.65"><strong style="color:#272822">Site visit follow-up</strong><br />Your visit request is pending team review. Any proposed time remains unconfirmed until our team confirms the visit.</div>`
    : "";
  const appointmentFollowUpText = input.appointmentFollowUp
    ? "Site visit follow-up: Your visit request is pending team review. Any proposed time remains unconfirmed until our team confirms the visit."
    : "";
  const html = renderEmailShell(config, "Thank you for requesting a quote", `
    <p style="margin:0;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Project brief received</p>
    <h1 style="margin:8px 0 8px;font-family:Georgia,serif;font-size:30px;font-weight:normal">Thank you, ${escapeHtml(firstName)}.</h1>
    <p style="margin:0 0 24px;color:#756f67;font-size:14px;line-height:1.65">We received your project details. Our team will review the brief and contact you about the next useful step.</p>
    ${appointmentFollowUpHtml}
    <table style="border-collapse:collapse;width:100%">${renderQuoteEmailRows(rows)}</table>
    ${emailContext.selectedGate ? renderSelectedGateBlock(emailContext.selectedGate) : ""}
    <div style="margin-top:24px"><p style="margin:0 0 10px;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Your notes</p><p style="white-space:pre-wrap;margin:0;padding:14px;background:#fbfaf7;border:1px solid #ebe6dd;color:#756f67;font-size:13px;line-height:1.6">${escapeHtml(notes)}</p></div>
    ${renderSuggestionBlock(emailContext.suggestions)}
     <p style="margin:28px 0 0;color:#756f67;font-size:13px;line-height:1.6">${input.serviceZone === "extended"
       ? input.fulfillmentOption === "fabrication_pickup"
         ? "This address is outside our free on-site quote area. We can also prepare the fabrication for workshop pickup."
         : input.fulfillmentOption === "fabrication_delivery"
           ? "This address is outside our free delivery quote area. Delivery travel will be included in the final proposal."
           : "This address is outside our free on-site quote area. Travel for measurement and installation will be included in the final proposal."
       : "We look forward to speaking with you and learning more about the property."}</p>
  `);
  const text = [
    `Hi ${firstName},`,
    "",
    "Thank you for choosing Iron Transformation. We received your project details and our team will review your request. We will be in touch soon to discuss the next steps and schedule a site visit if needed.",
    appointmentFollowUpText,
    "",
    "Your quote request",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    `Notes: ${notes}`,
    "",
    emailContext.selectedGate ? `Selected gate: ${emailContext.selectedGate.name}\nCatalog code: ${emailContext.selectedGate.code}\nImages:\n${emailContext.selectedGate.images.map((image) => image.url).join("\n")}` : "",
    emailContext.suggestions.length ? `You may also like:\n${emailContext.suggestions.map((suggestion) => `${suggestion.name}: ${suggestion.href}`).join("\n")}` : "",
    "",
    "",
      input.serviceZone === "extended"
        ? input.fulfillmentOption === "fabrication_pickup"
          ? "This address is outside our free on-site quote area. We can also prepare the fabrication for workshop pickup."
          : input.fulfillmentOption === "fabrication_delivery"
            ? "This address is outside our free delivery quote area. Delivery travel will be included in the final proposal."
            : "This address is outside our free on-site quote area. Travel for measurement and installation will be included in the final proposal."
       : "We look forward to speaking with you.",
    "Iron Transformation",
  ].join("\n");
  return sendMarketingEmail({
    to: input.customerEmail,
    recipientName: input.customerName,
    subject: "Thank you for requesting a quote — Iron Transformation",
    html,
    text,
    idempotencyKey: input.idempotencyKey,
  });
}

/**
 * Sends the admin's review response to the quote requester.
 *
 * The message is intentionally supplied as plain text by the admin UI and
 * escaped here before being rendered as HTML. This keeps the review workflow
 * flexible without allowing an internal note or pasted markup to become
 * executable email content.
 */
export async function sendQuoteReviewEmail(input: {
  customerName: string;
  customerEmail: string;
  language: "es" | "en";
  subject: string;
  message: string;
  projectType?: string | null;
  finish?: string | null;
  finishColorHex?: string | null;
}) {
  const isSpanish = input.language === "es";
  const firstName = input.customerName.trim().split(/\s+/)[0] || (isSpanish ? "cliente" : "there");
  const message = input.message.trim();
  const messageHtml = escapeHtml(message).replace(/\r?\n/g, "<br />");
  const projectLabel = input.projectType?.trim() || "custom ironwork";
  const greeting = isSpanish ? `Hola ${firstName}` : `Hello ${firstName}`;
  const quoteContext = isSpanish
    ? `Sobre tu solicitud de ${projectLabel}.${input.finish ? ` Acabado: ${formatQuoteFinish(input.finish, input.finishColorHex)}.` : ""}`
    : `Regarding your ${projectLabel} quote request.${input.finish ? ` Finish: ${formatQuoteFinish(input.finish, input.finishColorHex)}.` : ""}`;
  const closing = isSpanish ? "Saludos," : "Best,";
  const contact = isSpanish
    ? `Responde a este correo o contáctanos en ${BUSINESS_EMAIL}.`
    : `Reply to this email or contact us at ${BUSINESS_EMAIL}.`;
  const html = `
    <div style="font-family:Arial,sans-serif;color:#272822;max-width:680px;line-height:1.6">
      <div style="border-top:6px solid #c9a66b;padding:30px 0 8px">
        <p style="margin:0;letter-spacing:3px;font-size:12px;color:#9b7845;font-weight:bold">IRON TRANSFORMATION</p>
      </div>
       <p style="margin:18px 0 0">${escapeHtml(greeting)},</p>
      <p style="white-space:pre-wrap;margin:18px 0">${messageHtml}</p>
      <div style="margin:26px 0;padding:14px 16px;border-left:4px solid #c9a66b;background:#f4eee5;color:#5f5a51;font-size:13px">
         ${escapeHtml(quoteContext)}
      </div>
       <p style="margin:24px 0 0">${escapeHtml(closing)}<br /><strong>Iron Transformation</strong></p>
      <p style="margin:24px 0 0;color:#756f65;font-size:12px">
         ${escapeHtml(contact)}
      </p>
    </div>
  `;
  const text = [
    `${greeting},`,
    "",
    message,
    "",
    quoteContext,
    "",
    closing,
    "Iron Transformation",
    "",
    contact,
  ].join("\n");

  return sendMarketingEmail({
    to: input.customerEmail,
    recipientName: input.customerName,
    subject: input.subject.trim(),
    html,
    text,
  });
}

export async function sendQuoteAppointmentInvitationEmail(input: {
  customerName: string;
  customerEmail: string;
  projectType: string;
  finish?: string | null;
  finishColorHex?: string | null;
  bookingUrl: string;
  quoteId: number;
  idempotencyKey?: string;
}) {
  const config = await getEmailConfig();
  const firstName = input.customerName.trim().split(/\s+/)[0] || "there";
  const html = renderEmailShell(config, "Choose a site visit time", `
    <p style="margin:0;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">A note from Laura · Iron Transformation</p>
    <h1 style="margin:8px 0 10px;font-family:Georgia,serif;font-size:30px;font-weight:normal">Let’s choose a time for your visit, ${escapeHtml(firstName)}.</h1>
    <p style="margin:0 0 18px;color:#756f67;font-size:14px;line-height:1.65">We received your request for ${escapeHtml(input.projectType)}. Laura would like to coordinate a site visit so our team can review the project, take measurements, and confirm the next useful details.</p>
    ${input.finish ? `<p style="margin:0 0 18px;color:#756f67;font-size:13px">Selected finish: ${escapeHtml(formatQuoteFinish(input.finish, input.finishColorHex))}</p>` : ""}
    <p style="margin:0 0 24px;color:#756f67;font-size:14px;line-height:1.65">Choose an available weekday time in Iron Transformation’s private booking calendar. The slot is checked again when you confirm, so the appointment stays accurate.</p>
    <p style="margin:0 0 28px"><a href="${escapeHtml(input.bookingUrl)}" style="display:inline-block;background:#272822;color:#ffffff;padding:14px 22px;text-decoration:none;font-size:13px;font-weight:bold">Choose a visit time</a></p>
    <p style="margin:0;color:#8a8379;font-size:12px;line-height:1.6">If the button does not work, copy this link into your browser:<br />${escapeHtml(input.bookingUrl)}</p>
  `);
  const text = [
    `Hi ${firstName},`,
    "",
    `Laura from Iron Transformation would like to coordinate a site visit for your ${input.projectType} project.`,
    input.finish ? `Selected finish: ${formatQuoteFinish(input.finish, input.finishColorHex)}` : "",
    "Choose an available weekday time here:",
    input.bookingUrl,
    "",
    "This private Iron Transformation booking link can be used once to reserve a visit.",
    "",
    "Iron Transformation",
  ].join("\n");
  return sendMarketingEmail({
    to: input.customerEmail,
    recipientName: input.customerName,
    subject: "Choose a site visit time — Iron Transformation",
    html,
    text,
    idempotencyKey: input.idempotencyKey || `quote:${input.quoteId}:appointment-invitation`,
  });
}

export async function sendQuoteAppointmentConfirmationEmail(input: {
  customerName: string;
  customerEmail: string;
  projectType: string;
  finish?: string | null;
  finishColorHex?: string | null;
  start: Date;
  end: Date;
  timezone: string;
  phoneConfirmationRequired?: boolean;
  idempotencyKey?: string;
}) {
  const config = await getEmailConfig();
  const firstName = input.customerName.trim().split(/\s+/)[0] || "there";
  const start = input.start.toLocaleString("en-US", { dateStyle: "full", timeStyle: "short", timeZone: input.timezone });
  const end = input.end.toLocaleTimeString("en-US", { timeStyle: "short", timeZone: input.timezone });
  const emailTitle = input.phoneConfirmationRequired ? "Site visit request received" : "Site visit confirmed";
  const eyebrow = input.phoneConfirmationRequired ? "Visit request received" : "Visit confirmed";
  const heading = input.phoneConfirmationRequired
    ? `Your requested time is being held, ${escapeHtml(firstName)}.`
    : `You’re on the calendar, ${escapeHtml(firstName)}.`;
  const message = input.phoneConfirmationRequired
    ? "We’ve held your requested Iron Transformation site visit time while our team reviews it. The visit is not confirmed until our team confirms it."
    : `Your Iron Transformation site visit for ${escapeHtml(input.projectType)} is confirmed.`;
  const textMessage = input.phoneConfirmationRequired
    ? "We’ve held your requested site visit time while our team reviews it. The visit is not confirmed until our team confirms it."
    : `Your Iron Transformation site visit for ${input.projectType} is confirmed.`;
  const html = renderEmailShell(config, emailTitle, `
    <p style="margin:0;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">${eyebrow}</p>
    <h1 style="margin:8px 0 10px;font-family:Georgia,serif;font-size:30px;font-weight:normal">${heading}</h1>
    <p style="margin:0 0 20px;color:#756f67;font-size:14px;line-height:1.65">${message}</p>
    <div style="margin:0;padding:16px;background:#fbfaf7;border:1px solid #ebe6dd;color:#756f67;font-size:14px;line-height:1.7">
      <strong style="color:#272822">${escapeHtml(start)}–${escapeHtml(end)}</strong><br />
      Time zone: ${escapeHtml(input.timezone)}${input.finish ? `<br />Selected finish: ${escapeHtml(formatQuoteFinish(input.finish, input.finishColorHex))}` : ""}
    </div>
    <p style="margin:24px 0 0;color:#756f67;font-size:13px;line-height:1.6">If you need to change the appointment, reply to this email and our team will help.</p>
  `);
  const text = [
    `Hi ${firstName},`,
    "",
    textMessage,
    `${start}–${end}`,
    `Time zone: ${input.timezone}`,
    input.finish ? `Selected finish: ${formatQuoteFinish(input.finish, input.finishColorHex)}` : "",
    "",
    "If you need to change the appointment, reply to this email and our team will help.",
  ].join("\n");
  return sendMarketingEmail({
    to: input.customerEmail,
    recipientName: input.customerName,
    subject: input.phoneConfirmationRequired
      ? "We received your site visit request — Iron Transformation"
      : "Your site visit is confirmed — Iron Transformation",
    html,
    text,
    idempotencyKey: input.idempotencyKey,
  });
}

export async function sendQuoteAppointmentCancellationEmail(input: {
  customerName: string;
  customerEmail: string;
  projectType: string;
  finish?: string | null;
  finishColorHex?: string | null;
  start: Date;
  timezone: string;
  idempotencyKey?: string;
}) {
  const config = await getEmailConfig();
  const firstName = input.customerName.trim().split(/\s+/)[0] || "there";
  const start = input.start.toLocaleString("en-US", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: input.timezone,
  });
  const title = "Site visit cancelled";
  const message = `Your Iron Transformation site visit for ${escapeHtml(input.projectType)} has been cancelled.`;
  const html = renderEmailShell(config, title, `
    <p style="margin:0;color:#9b7040;font-size:10px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">Visit update</p>
    <h1 style="margin:8px 0 10px;font-family:Georgia,serif;font-size:30px;font-weight:normal">Your visit was cancelled, ${escapeHtml(firstName)}.</h1>
    <p style="margin:0 0 20px;color:#756f67;font-size:14px;line-height:1.65">${message}</p>
    <div style="margin:0;padding:16px;background:#fbfaf7;border:1px solid #ebe6dd;color:#756f67;font-size:14px;line-height:1.7">
      <strong style="color:#272822">${escapeHtml(start)}</strong><br />
      Time zone: ${escapeHtml(input.timezone)}${input.finish ? `<br />Selected finish: ${escapeHtml(formatQuoteFinish(input.finish, input.finishColorHex))}` : ""}
    </div>
    <p style="margin:24px 0 0;color:#756f67;font-size:13px;line-height:1.6">Reply to this email if you would like help choosing a new time.</p>
  `);
  const text = [
    `Hi ${firstName},`,
    "",
    `Your Iron Transformation site visit for ${input.projectType} has been cancelled.`,
    start,
    `Time zone: ${input.timezone}`,
    input.finish ? `Selected finish: ${formatQuoteFinish(input.finish, input.finishColorHex)}` : "",
    "",
    "Reply to this email if you would like help choosing a new time.",
  ].join("\n");
  return sendMarketingEmail({
    to: input.customerEmail,
    recipientName: input.customerName,
    subject: "Your site visit was cancelled — Iron Transformation",
    html,
    text,
    idempotencyKey: input.idempotencyKey,
  });
}