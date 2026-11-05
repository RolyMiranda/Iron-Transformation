export function leadContactKey(form: Record<string, unknown>): string {
  const phone = typeof form.customerPhone === "string" ? form.customerPhone.trim() : "";
  const email = typeof form.customerEmail === "string" ? form.customerEmail.trim().toLowerCase() : "";
  const digits = phone.replace(/\D/g, "");
  const validPhone = /^\+?[0-9().\-\s]+$/.test(phone) && digits.length >= 7 && digits.length <= 15;
  const validEmail = email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  return validPhone || validEmail ? JSON.stringify([validPhone ? phone : "", validEmail ? email : ""]) : "";
}
