export type AdminAlertPreferences = {
  callSoundEnabled: boolean;
  quoteSoundEnabled: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
};

const STORAGE_KEY = "iron.admin-alert-preferences.v1";

export const DEFAULT_ADMIN_ALERT_PREFERENCES: AdminAlertPreferences = {
  callSoundEnabled: true,
  quoteSoundEnabled: true,
  quietHoursEnabled: false,
  quietHoursStart: "21:00",
  quietHoursEnd: "08:00",
};

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function readAdminAlertPreferences(): AdminAlertPreferences {
  if (typeof window === "undefined") return DEFAULT_ADMIN_ALERT_PREFERENCES;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_ADMIN_ALERT_PREFERENCES;
    const parsed: unknown = JSON.parse(stored);
    if (typeof parsed !== "object" || parsed === null) return DEFAULT_ADMIN_ALERT_PREFERENCES;
    const value = parsed as Partial<AdminAlertPreferences>;
    return {
      callSoundEnabled: typeof value.callSoundEnabled === "boolean"
        ? value.callSoundEnabled
        : DEFAULT_ADMIN_ALERT_PREFERENCES.callSoundEnabled,
      quoteSoundEnabled: typeof value.quoteSoundEnabled === "boolean"
        ? value.quoteSoundEnabled
        : DEFAULT_ADMIN_ALERT_PREFERENCES.quoteSoundEnabled,
      quietHoursEnabled: typeof value.quietHoursEnabled === "boolean"
        ? value.quietHoursEnabled
        : DEFAULT_ADMIN_ALERT_PREFERENCES.quietHoursEnabled,
      quietHoursStart: isTime(value.quietHoursStart)
        ? value.quietHoursStart
        : DEFAULT_ADMIN_ALERT_PREFERENCES.quietHoursStart,
      quietHoursEnd: isTime(value.quietHoursEnd)
        ? value.quietHoursEnd
        : DEFAULT_ADMIN_ALERT_PREFERENCES.quietHoursEnd,
    };
  } catch {
    return DEFAULT_ADMIN_ALERT_PREFERENCES;
  }
}

export function writeAdminAlertPreferences(value: AdminAlertPreferences) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    // Keep the current browser session usable when storage is unavailable.
  }
}

export function isWithinAdminQuietHours(preferences: AdminAlertPreferences, now = new Date()) {
  if (!preferences.quietHoursEnabled || preferences.quietHoursStart === preferences.quietHoursEnd) {
    return false;
  }
  const current = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  if (preferences.quietHoursStart < preferences.quietHoursEnd) {
    return current >= preferences.quietHoursStart && current < preferences.quietHoursEnd;
  }
  return current >= preferences.quietHoursStart || current < preferences.quietHoursEnd;
}