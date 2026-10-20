import { useEffect, useRef } from "react";
import { isWithinAdminQuietHours, readAdminAlertPreferences } from "@/lib/adminAlertPreferences";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const POLL_INTERVAL_MS = 15_000;

type AdminAlertNotification = {
  id: number | string;
  type: string;
};

function getAudioContextConstructor() {
  return window.AudioContext
    || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

function playAdminActivityAlert(context: AudioContext, type: "quote_created" | "voice_call_new" | "voice_call_lead", delaySeconds = 0) {
  if (context.state === "suspended") void context.resume();

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime + delaySeconds;
  const isCallAlert = type === "voice_call_new" || type === "voice_call_lead";
  const [firstFrequency, secondFrequency] = isCallAlert ? [880, 1174] : [523, 659];

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(firstFrequency, now);
  oscillator.frequency.setValueAtTime(secondFrequency, now + 0.14);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
  gain.gain.setValueAtTime(0.0001, now + 0.14);
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.155);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.35);
}

export default function AdminActivityAlertSound() {
  const seenNotificationIds = useRef(new Set<string>());
  const initialized = useRef(false);
  const audioContext = useRef<AudioContext | null>(null);

  useEffect(() => {
    const unlockAudio = () => {
      if (audioContext.current) {
        void audioContext.current.resume();
        return;
      }

      const AudioContextConstructor = getAudioContextConstructor();
      if (!AudioContextConstructor) return;
      audioContext.current = new AudioContextConstructor();
      void audioContext.current.resume();
    };

    const loadNewActivityNotifications = async () => {
      try {
        const response = await fetch(`${BASE}/api/admin/notifications?limit=100&category=all`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!response.ok) return;

        const payload = await response.json() as { notifications?: AdminAlertNotification[] };
        const notifications = (payload.notifications ?? []).filter((notification) =>
          notification.type === "quote_created"
          || notification.type === "voice_call_new"
          || notification.type === "voice_call_lead",
        );
        const newNotifications = notifications.filter((notification) =>
          !seenNotificationIds.current.has(String(notification.id)),
        );
        const notificationIds = notifications.map((notification) => String(notification.id));

        if (!initialized.current) {
          seenNotificationIds.current = new Set(notificationIds);
          initialized.current = true;
          return;
        }

        notificationIds.forEach((id) => seenNotificationIds.current.add(id));
        const hasNewCall = newNotifications.some((notification) =>
          notification.type === "voice_call_new" || notification.type === "voice_call_lead",
        );
        const hasNewQuote = newNotifications.some((notification) => notification.type === "quote_created");
        const preferences = readAdminAlertPreferences();
        if (isWithinAdminQuietHours(preferences)) return;
        if (audioContext.current) {
          const playCallSound = hasNewCall && preferences.callSoundEnabled;
          const playQuoteSound = hasNewQuote && preferences.quoteSoundEnabled;
          if (playCallSound) playAdminActivityAlert(audioContext.current, "voice_call_new");
          if (playQuoteSound) playAdminActivityAlert(audioContext.current, "quote_created", playCallSound ? 0.5 : 0);
        }
      } catch {
        // The dashboard continues to work if alert polling is unavailable.
      }
    };

    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio);
    window.addEventListener("touchstart", unlockAudio, { passive: true });
    void loadNewActivityNotifications();
    const interval = window.setInterval(() => void loadNewActivityNotifications(), POLL_INTERVAL_MS);

    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      window.removeEventListener("touchstart", unlockAudio);
      window.clearInterval(interval);
      audioContext.current?.close();
      audioContext.current = null;
    };
  }, []);

  return null;
}