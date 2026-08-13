import nodemailer from "nodemailer";
import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, systemSettingsTable } from "@workspace/db";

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
  businessAddress?: string;
  siteUrl?: string;
  confirmedAt?: string | null;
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
    "email_smtp_password", "email_from_name", "email_from_address", "email_reply_to",
    "email_business_address", "email_site_url",
    "email_smtp_confirmed_at",
  ];
  const values = Object.fromEntries(await Promise.all(keys.map(async (key) => [key, await getSetting(key)])));
  return {
    provider: values.email_provider === "resend" ? "resend" : "smtp",
    resendApiKey: values.email_resend_api_key ?? "",
    host: values.email_smtp_host ?? "",
    port: Number(values.email_smtp_port ?? 587),
    secure: values.email_smtp_secure === "true",
    user: values.email_smtp_user ?? "",
    password: values.email_smtp_password ?? "",
    fromName: values.email_from_name ?? "",
    fromAddress: values.email_from_address ?? "",
    replyTo: values.email_reply_to ?? undefined,
    businessAddress: values.email_business_address ?? undefined,
    siteUrl: values.email_site_url ?? undefined,
    confirmedAt: values.email_smtp_confirmed_at,
  };
}

export function emailConfigReady(config: EmailConfig): boolean {
  if (config.provider === "resend") {
    return Boolean(config.resendApiKey && config.fromName && config.fromAddress);
  }
  return Boolean(config.host && config.port > 0 && config.user && config.password && config.fromName && config.fromAddress);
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
}) {
  const config = await getEmailConfig();
  if (config.provider === "resend") {
    if (!emailConfigReady(config)) throw new Error("Complete Resend API and sender configuration before sending email.");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${config.fromName} <${config.fromAddress}>`,
        to: [input.to],
        reply_to: config.replyTo || undefined,
        subject: input.subject,
        html: input.html,
        text: input.text || undefined,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const payload = await response.json().catch(() => ({})) as { id?: string; message?: string; name?: string };
    if (!response.ok || !payload.id) {
      throw new Error(payload.message || payload.name || `Resend request failed (${response.status}).`);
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