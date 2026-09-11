import nodemailer from "nodemailer";
import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";
import { ReplitConnectors } from "@replit/connectors-sdk";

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
  confirmedAt?: string | null;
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

export async function getEmailConfig(): Promise<EmailConfig> {
  const keys = [
    "email_provider", "email_resend_api_key",
    "email_smtp_host", "email_smtp_port", "email_smtp_secure", "email_smtp_user",
    "email_smtp_password", "email_from_name", "email_from_address", "email_reply_to", "email_domain",
    "email_business_address", "email_site_url",
    "shipping_origin_address", "shipping_origin_city", "shipping_origin_state", "shipping_origin_zip",
    "email_smtp_confirmed_at",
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
    confirmedAt: values.email_smtp_confirmed_at,
  };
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
  city?: string | null;
  zipCode?: string | null;
  projectType: string;
  style?: string | null;
  material?: string | null;
  finish?: string | null;
  width?: number | null;
  height?: number | null;
  sections?: number | null;
  notes?: string | null;
  contactPreference: string;
  pageSource?: string | null;
  imageUrls?: string[] | null;
  createdAt?: Date | string;
}) {
  const location = [input.city, input.zipCode].filter(Boolean).join(", ") || "Not provided";
  const dimensions = input.width && input.height
    ? `${input.width} ft × ${input.height} ft (${input.sections ?? 1} sections)`
    : "To confirm on site";
  const createdAt = input.createdAt
    ? new Date(input.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  const imageUrls = input.imageUrls?.filter(Boolean) ?? [];
  const rows = [
    ["Name", input.customerName],
    ["Email", input.customerEmail || "Not provided"],
    ["Phone", input.customerPhone || "Not provided"],
    ["Location", location],
    ["Project type", input.projectType],
    ["Style", input.style || "Not provided"],
    ["Material", input.material || "Not provided"],
    ["Finish", input.finish || "Not provided"],
    ["Dimensions", dimensions],
    ["Contact preference", input.contactPreference],
    ["Source", input.pageSource || "Quote form"],
    ["Submitted", createdAt],
  ];
  const htmlRows = rows
    .map(([label, value]) => `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e0d8;color:#756f65;font-size:12px">${escapeHtml(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #e5e0d8;font-size:14px">${escapeHtml(value)}</td></tr>`)
    .join("");
  const html = `
    <div style="font-family:Arial,sans-serif;color:#272822;max-width:680px">
      <h1 style="font-size:22px;margin:0 0 6px">New quote request</h1>
      <p style="margin:0 0 20px;color:#756f65">Iron Transformation · ${escapeHtml(createdAt)}</p>
      <table style="border-collapse:collapse;width:100%;background:#faf8f4">${htmlRows}</table>
      <h2 style="font-size:15px;margin:24px 0 8px">Notes</h2>
      <p style="white-space:pre-wrap;background:#faf8f4;border:1px solid #e5e0d8;padding:12px">${escapeHtml(input.notes || "No additional notes.")}</p>
      ${imageUrls.length ? `<h2 style="font-size:15px;margin:24px 0 8px">Customer photos</h2><ul>${imageUrls.map((url) => `<li><a href="${escapeHtml(url)}">${escapeHtml(url)}</a></li>`).join("")}</ul>` : ""}
    </div>
  `;
  const text = [
    "New quote request",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    `Notes: ${input.notes || "No additional notes."}`,
    imageUrls.length ? `Customer photos:\n${imageUrls.join("\n")}` : "",
  ].filter(Boolean).join("\n");
  const subject = `New quote request · ${input.projectType} · ${input.customerName}`;
  const result = await sendMarketingEmail({
    to: BUSINESS_EMAIL,
    subject,
    html,
    text,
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
  const rows = [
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
  city?: string | null;
  zipCode?: string | null;
  projectType: string;
  style?: string | null;
  material?: string | null;
  finish?: string | null;
  width?: number | null;
  height?: number | null;
  sections?: number | null;
  estimatedMin?: number | null;
  estimatedMax?: number | null;
  notes?: string | null;
  contactPreference: string;
  createdAt?: Date | string;
  idempotencyKey?: string;
}) {
  const firstName = input.customerName.trim().split(/\s+/)[0] || "there";
  const location = [input.city, input.zipCode].filter(Boolean).join(", ") || "To be confirmed";
  const dimensions = input.width != null && input.height != null
    ? `${input.width} ft × ${input.height} ft (${input.sections ?? 1} sections)`
    : "To be confirmed during the site review";
  const estimate = input.estimatedMin != null && input.estimatedMax != null
    ? `$${Math.round(input.estimatedMin).toLocaleString("en-US")} – $${Math.round(input.estimatedMax).toLocaleString("en-US")}`
    : "To be confirmed after the site review";
  const submittedAt = input.createdAt
    ? new Date(input.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })
    : new Date().toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
  const rows = [
    ["Project type", input.projectType],
    ["Style", input.style || "To be confirmed"],
    ["Material", input.material || "To be confirmed"],
    ["Finish", input.finish || "To be confirmed"],
    ["Dimensions", dimensions],
    ["Location", location],
    ["Preliminary estimate", estimate],
    ["Preferred contact", input.contactPreference],
    ["Submitted", submittedAt],
  ];
  const htmlRows = rows
    .map(([label, value]) => `<tr><td style="padding:8px 12px;border-bottom:1px solid #e5e0d8;color:#756f65;font-size:12px">${escapeHtml(label)}</td><td style="padding:8px 12px;border-bottom:1px solid #e5e0d8;font-size:14px">${escapeHtml(value)}</td></tr>`)
    .join("");
  const notes = input.notes?.trim() || "No additional notes.";
  const html = `
    <div style="font-family:Arial,sans-serif;color:#272822;max-width:680px;line-height:1.5">
      <h1 style="font-size:24px;margin:0 0 8px">Thank you for requesting a quote</h1>
      <p style="margin:0 0 20px;color:#756f65">Hi ${escapeHtml(firstName)},</p>
      <p>Thank you for choosing Iron Transformation. We received your project details and our team will review your request. We will be in touch soon to discuss the next steps and schedule a site visit if needed.</p>
      <h2 style="font-size:16px;margin:24px 0 8px">Your quote request</h2>
      <table style="border-collapse:collapse;width:100%;background:#faf8f4">${htmlRows}</table>
      <h2 style="font-size:16px;margin:24px 0 8px">Notes</h2>
      <p style="white-space:pre-wrap;background:#faf8f4;border:1px solid #e5e0d8;padding:12px">${escapeHtml(notes)}</p>
      <p style="margin:24px 0 0;color:#756f65;font-size:13px">The estimate shown is preliminary. Final pricing depends on the site conditions, measurements, design details, materials, finish, and installation requirements.</p>
      <p style="margin:20px 0 0">We look forward to speaking with you.</p>
      <p style="margin:20px 0 0"><strong>Iron Transformation</strong></p>
    </div>
  `;
  const text = [
    `Hi ${firstName},`,
    "",
    "Thank you for choosing Iron Transformation. We received your project details and our team will review your request. We will be in touch soon to discuss the next steps and schedule a site visit if needed.",
    "",
    "Your quote request",
    ...rows.map(([label, value]) => `${label}: ${value}`),
    "",
    `Notes: ${notes}`,
    "",
    "The estimate shown is preliminary. Final pricing depends on the site conditions, measurements, design details, materials, finish, and installation requirements.",
    "",
    "We look forward to speaking with you.",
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
}) {
  const isSpanish = input.language === "es";
  const firstName = input.customerName.trim().split(/\s+/)[0] || (isSpanish ? "cliente" : "there");
  const message = input.message.trim();
  const messageHtml = escapeHtml(message).replace(/\r?\n/g, "<br />");
  const projectLabel = input.projectType?.trim() || "custom ironwork";
  const greeting = isSpanish ? `Hola ${firstName}` : `Hello ${firstName}`;
  const quoteContext = isSpanish
    ? `Sobre tu solicitud de ${projectLabel}.`
    : `Regarding your ${projectLabel} quote request.`;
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