type LeadAlert = {
  name: string;
  phone: string;
  projectType: string;
  city?: string | null;
  source: string;
};

function configuredSmsRecipient() {
  return process.env.LEAD_ALERT_SMS_TO?.trim() || process.env.TWILIO_ADMIN_TO?.trim() || "";
}

export async function sendLeadAlertSms(lead: LeadAlert): Promise<{ sent: boolean; reason?: string }> {
  const accountSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const apiKeySid = process.env.TWILIO_API_KEY_SID?.trim();
  const apiKeySecret = process.env.TWILIO_API_KEY_SECRET?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  const to = configuredSmsRecipient();

  if (!accountSid || !apiKeySid || !apiKeySecret || !from || !to) {
    return { sent: false, reason: "Twilio lead alert is not fully configured." };
  }

  const location = lead.city?.trim() ? ` in ${lead.city.trim()}` : "";
  const body = `New ${lead.source} lead: ${lead.name} requested ${lead.projectType}${location}. Call ${lead.phone}.`;
  const params = new URLSearchParams({
    To: to,
    From: from,
    Body: body.slice(0, 1_600),
  });
  const authorization = Buffer.from(`${apiKeySid}:${apiKeySecret}`).toString("base64");
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${authorization}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params,
    },
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Twilio lead alert failed (${response.status}): ${detail.slice(0, 240)}`);
  }

  return { sent: true };
}