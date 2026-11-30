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
      className="cookie-consent fixed bottom-[calc(4rem+env(safe-area-inset-bottom)+4.5rem)] left-3 right-3 z-[70] mx-auto max-h-[220px] w-auto max-w-4xl border border-primary/45 bg-[#211f1b] px-3 pb-3 pt-3 text-[#f7f1e8] shadow-[0_18px_60px_rgba(25,21,16,0.28)] sm:max-h-none sm:px-7 sm:py-5 sm:pb-5 lg:bottom-[calc(4rem+env(safe-area-inset-bottom)+1rem)] lg:left-auto lg:right-4 lg:mx-0 lg:w-[22rem] lg:max-w-[calc(100vw-2rem)] lg:px-5 lg:py-4 xl:right-6"
      role="dialog"
      aria-label={t("cookies.aria_label")}
      aria-live="polite"
    >
      <div className="flex max-h-[calc(100dvh-6rem)] flex-col gap-2 overflow-y-auto md:flex-row md:items-center md:justify-between md:gap-4 lg:flex-col lg:items-stretch lg:justify-start lg:gap-3">
        <div className="flex items-start gap-4">
          <div className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center border border-primary/50 text-primary sm:flex">
            <Cookie className="h-5 w-5" />
          </div>
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-primary sm:text-xs sm:tracking-[0.2em]">
              {t("cookies.eyebrow")}
            </p>
            <h2 className="font-display text-base leading-tight text-[#fffaf1] sm:text-xl">{t("cookies.title")}</h2>
            <p className="mt-1 max-w-2xl text-[11px] leading-snug text-[#d2c9bc] sm:text-sm sm:leading-relaxed">
              {t("cookies.description")}
            </p>
            <p className="mt-1 text-[10px] leading-snug text-[#a9a096] sm:mt-2 sm:text-xs">{t("cookies.necessary_note")}</p>
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-row md:flex-col lg:grid lg:grid-cols-1">
          <button
            type="button"
            onClick={() => choose("rejected")}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap border border-[#85786b] px-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[#f7f1e8] transition-colors hover:border-primary hover:text-primary sm:h-11 sm:min-h-0 sm:w-auto sm:gap-2 sm:px-4 sm:text-xs sm:tracking-[0.14em]"
          >
            <X className="h-3.5 w-3.5" />
            {t("cookies.reject")}
          </button>
          <button
            type="button"
            onClick={() => choose("accepted")}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap bg-primary px-2 text-[10px] font-bold uppercase tracking-[0.08em] text-primary-foreground transition-all hover:bg-primary/90 sm:h-11 sm:min-h-0 sm:w-auto sm:gap-2 sm:px-4 sm:text-xs sm:tracking-[0.14em]"
          >
            <Check className="h-3.5 w-3.5" />
            {t("cookies.accept")}
          </button>
        </div>
      </div>
    </aside>
  );
}