import { useEffect, useState } from "react";
import { MessageSquare, Phone, X } from "lucide-react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import { trackEvent } from "@/lib/analytics";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
const FALLBACK_PHONE = "+1 813 797 2316";
// Give visitors time to understand the page before asking for contact.
const INITIAL_DELAY = 45_000;
const REPEAT_DELAY = 5 * 60_000;

export default function CallIntentModal() {
  const { t } = useTranslation();
  const [location] = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [businessPhone, setBusinessPhone] = useState(FALLBACK_PHONE);

  useEffect(() => {
    if (location !== "/") return;

    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => (response.ok ? response.json() : null))
      .then((profile) => {
        if (profile?.businessPhone) setBusinessPhone(profile.businessPhone);
      })
      .catch(() => undefined);
  }, [location]);

  useEffect(() => {
    if (location !== "/") {
      setIsOpen(false);
      return;
    }

    let repeatTimer: number | undefined;
    const initialTimer = window.setTimeout(() => {
      setIsOpen(true);
      repeatTimer = window.setInterval(() => setIsOpen(true), REPEAT_DELAY);
    }, INITIAL_DELAY);

    return () => {
      window.clearTimeout(initialTimer);
      if (repeatTimer !== undefined) window.clearInterval(repeatTimer);
      setIsOpen(false);
    };
  }, [location]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  if (location !== "/" || !isOpen) return null;

  const phoneNumber = businessPhone.replace(/[^\d+]/g, "");
  const phoneHref = `tel:${phoneNumber}`;
  const smsHref = `sms:${phoneNumber}?body=${encodeURIComponent(
    "Hi, I would like to talk about a custom ironwork project.",
  )}`;

  const handlePhoneClick = () => {
    trackEvent("phone_click", { page_source: "home", source: "call_intent_modal" });
    setIsOpen(false);
  };

  const handleSmsClick = () => {
    trackEvent("sms_click", { page_source: "home", source: "call_intent_modal" });
    setIsOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-foreground/45 p-3 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setIsOpen(false);
      }}
      data-testid="overlay-call-intent"
    >
      <section
        className="relative w-full max-w-xl border border-primary/50 bg-background p-6 shadow-[0_24px_80px_rgba(25,21,16,0.3)] animate-in fade-in slide-in-from-bottom-4 duration-300 sm:p-8"
        role="dialog"
        aria-modal="true"
        aria-labelledby="call-intent-title"
        aria-describedby="call-intent-description"
        data-testid="modal-call-intent"
      >
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
          aria-label={t("home.call_intent.close")}
          data-testid="button-close-call-intent"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="pr-10">
          <div className="mb-4 inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
            <span className="h-1.5 w-1.5 bg-primary" />
            {t("home.call_intent.eyebrow")}
          </div>
          <h2 id="call-intent-title" className="max-w-md text-3xl font-display font-bold uppercase leading-[0.95] tracking-[-0.04em] sm:text-4xl">
            {t("home.call_intent.title")}
          </h2>
          <p id="call-intent-description" className="mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground">
            {t("home.call_intent.description")}
          </p>
        </div>

        <a
          href={phoneHref}
          onClick={handlePhoneClick}
          className="mt-7 flex min-h-16 w-full items-center justify-center gap-3 bg-primary px-5 text-center text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-colors hover:bg-primary/90"
          data-testid="link-call-intent-phone"
        >
          <Phone className="h-5 w-5" />
          <span>
            {t("home.call_intent.call")} <span className="ml-1 block font-display text-xl tracking-tight sm:inline sm:text-lg">{businessPhone}</span>
          </span>
        </a>

        <div className="mt-3 grid grid-cols-2 gap-3">
          <a
            href={smsHref}
            onClick={handleSmsClick}
            className="inline-flex min-h-12 items-center justify-center gap-2 border border-border px-3 text-center text-[10px] font-bold uppercase tracking-[0.1em] transition-colors hover:border-primary hover:text-primary"
            data-testid="link-call-intent-sms"
          >
            <MessageSquare className="h-4 w-4" />
            {t("home.call_intent.text")}
          </a>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="min-h-12 border border-border px-3 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
            data-testid="button-continue-browsing"
          >
            {t("home.call_intent.continue")}
          </button>
        </div>
      </section>
    </div>
  );
}