const LAURA_TIME_ZONE = "America/New_York";
const OPEN_MINUTES = 8 * 60 + 15;
const CLOSE_MINUTES = 17 * 60;

export function isLauraOfficeHours(date = new Date()): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: LAURA_TIME_ZONE,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const weekday = parts.find((part) => part.type === "weekday")?.value;
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  const minute = Number(parts.find((part) => part.type === "minute")?.value);
  const totalMinutes = hour * 60 + minute;
  return weekday !== "Sat" && weekday !== "Sun" && totalMinutes >= OPEN_MINUTES && totalMinutes < CLOSE_MINUTES;
}

export function afterHoursReply(language: "en" | "es"): string {
  return language === "es"
    ? "Gracias por escribirnos. En este momento estamos fuera de nuestro horario de oficina (8:15 a. m. a 5:00 p. m., hora del Este). Déjanos tu nombre y número de teléfono en el formulario y nuestro equipo te contactará durante el horario de atención."
    : "Thanks for reaching out. We are currently outside our office hours (8:15 AM–5:00 PM Eastern). Please leave your name and phone number in the form, and our team will get back to you during business hours.";
}