import { useEffect, useRef } from "react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const POLL_INTERVAL_MS = 15_000;

type QuoteNotification = {
  id: number | string;
  type: string;
};

function getAudioContextConstructor() {
  return window.AudioContext
    || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
}

function playQuoteAlert(context: AudioContext) {
  if (context.state === "suspended") void context.resume();

  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const now = context.currentTime;

  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(740, now);
  oscillator.frequency.setValueAtTime(988, now + 0.14);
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

export default function AdminQuoteAlertSound() {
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

    const loadNewQuoteNotifications = async () => {
      try {
        const response = await fetch(`${BASE}/api/admin/notifications?limit=25&category=quotes`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!response.ok) return;

        const payload = await response.json() as { notifications?: QuoteNotification[] };
        const notifications = (payload.notifications ?? [])
          .filter((notification) => notification.type === "quote_created");
        const notificationIds = notifications.map((notification) => String(notification.id));

        if (!initialized.current) {
          seenNotificationIds.current = new Set(notificationIds);
          initialized.current = true;
          return;
        }

        const hasNewQuote = notificationIds.some((id) => !seenNotificationIds.current.has(id));
        notificationIds.forEach((id) => seenNotificationIds.current.add(id));
        if (hasNewQuote && audioContext.current) {
          playQuoteAlert(audioContext.current);
        }
      } catch {
        // The dashboard continues to work if the alert poll is unavailable.
      }
    };

    window.addEventListener("pointerdown", unlockAudio, { passive: true });
    window.addEventListener("keydown", unlockAudio);
    window.addEventListener("touchstart", unlockAudio, { passive: true });
    void loadNewQuoteNotifications();
    const interval = window.setInterval(() => void loadNewQuoteNotifications(), POLL_INTERVAL_MS);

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