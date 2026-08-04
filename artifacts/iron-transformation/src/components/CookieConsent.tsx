import { useEffect, useState } from "react";
import { Check, Cookie, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { getCookieConsent, setCookieConsent, type CookieConsent as ConsentValue } from "@/lib/cookieConsent";

export default function CookieConsent() {
  const { t } = useTranslation();
  const [location] = useLocation();
  const [consent, setConsent] = useState<ConsentValue | null>(() => getCookieConsent());

  useEffect(() => {
    const handleConsent = (event: Event) => {
      const next = (event as CustomEvent<ConsentValue>).detail;
      setConsent(next);
    };
    const reopen = () => setConsent(null);
    window.addEventListener("it-cookie-consent", handleConsent);
    window.addEventListener("it-cookie-preferences", reopen);
    return () => {
      window.removeEventListener("it-cookie-consent", handleConsent);
      window.removeEventListener("it-cookie-preferences", reopen);
    };
  }, []);

  if (consent || location.startsWith("/admin")) return null;

  const choose = (next: ConsentValue) => {
    setCookieConsent(next);
    setConsent(next);
  };

  return (
    <aside
      className="cookie-consent fixed bottom-5 left-1/2 z-[70] w-[calc(100%-2rem)] max-w-4xl -translate-x-1/2 border border-primary/45 bg-[#211f1b] px-5 py-5 text-[#f7f1e8] shadow-[0_18px_60px_rgba(25,21,16,0.28)] sm:px-7"
      role="dialog"
      aria-label={t("cookies.aria_label")}
      aria-live="polite"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <div className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center border border-primary/50 text-primary sm:flex">
            <Cookie className="h-5 w-5" />
          </div>
          <div>
            <p className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-primary">
              {t("cookies.eyebrow")}
            </p>
            <h2 className="font-display text-xl text-[#fffaf1]">{t("cookies.title")}</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#d2c9bc]">
              {t("cookies.description")}
            </p>
            <p className="mt-2 text-xs text-[#a9a096]">{t("cookies.necessary_note")}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row md:flex-col lg:flex-row">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="inline-flex h-10 items-center justify-center gap-2 border border-[#85786b] px-4 text-xs font-bold uppercase tracking-[0.14em] text-[#f7f1e8] transition-colors hover:border-primary hover:text-primary"
          >
            <X className="h-3.5 w-3.5" />
            {t("cookies.reject")}
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="inline-flex h-10 items-center justify-center gap-2 bg-primary px-4 text-xs font-bold uppercase tracking-[0.14em] text-primary-foreground transition-all hover:bg-primary/90"
          >
            <Check className="h-3.5 w-3.5" />
            {t("cookies.accept")}
          </button>
        </div>
      </div>
    </aside>
  );
}