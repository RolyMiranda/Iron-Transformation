import { useEffect, useRef } from "react";

type TurnstileWidgetApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
      theme?: "light" | "dark" | "auto";
      appearance?: "always" | "execute" | "interaction-only";
    },
  ) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileWidgetApi;
  }
}

const SCRIPT_ID = "cloudflare-turnstile-script";
const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() || "";

function loadTurnstileScript() {
  if (document.getElementById(SCRIPT_ID)) return Promise.resolve();

  return new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Turnstile failed to load"));
    document.head.appendChild(script);
  });
}

export function TurnstileWidget({
  onTokenChange,
  label = "Verificación de seguridad",
}: {
  onTokenChange: (token: string) => void;
  label?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const callbackRef = useRef(onTokenChange);
  callbackRef.current = onTokenChange;

  useEffect(() => {
    if (!siteKey || !containerRef.current) {
      callbackRef.current("");
      return;
    }

    let cancelled = false;
    const mount = async () => {
      try {
        await loadTurnstileScript();
        if (cancelled || !containerRef.current || !window.turnstile) return;
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          appearance: "always",
          theme: "light",
          callback: (token) => callbackRef.current(token),
          "expired-callback": () => callbackRef.current(""),
          "error-callback": () => callbackRef.current(""),
        });
      } catch {
        callbackRef.current("");
      }
    };

    void mount();
    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, []);

  if (!siteKey) return null;

  return (
    <div className="rounded border border-border bg-card/60 p-3">
      <div ref={containerRef} aria-label={label} />
      <p className="mt-2 text-[10px] leading-4 text-muted-foreground">{label}</p>
    </div>
  );
}