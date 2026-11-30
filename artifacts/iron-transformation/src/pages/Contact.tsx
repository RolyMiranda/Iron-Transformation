import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowRight, Clock3, ExternalLink, Mail, MapPin, Phone, ShieldCheck, Star } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { trackEvent } from "@/lib/analytics";
import { SERVICE_AREA_SUMMARY_EN, SERVICE_AREA_SUMMARY_ES } from "@workspace/service-area";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type BusinessProfile = {
  siteName: string;
  businessPhone: string;
  businessAddress: string;
  serviceArea: string;
  businessHours: string;
  email: string;
  licenseNumber?: string | null;
  googleReviewsUrl?: string | null;
  googleReviewsRating?: string | null;
  googleReviewsCount?: string | null;
};

const FALLBACK: BusinessProfile = {
  siteName: "Iron Transformation",
  businessPhone: "+1 813 797 2316",
  businessAddress: "Clearwater, FL",
  serviceArea: SERVICE_AREA_SUMMARY_EN,
  businessHours: "Mon–Fri 8AM–5PM · Sat 9AM–2PM",
  email: "sales@irontransformation.com",
};

export default function Contact() {
  const { i18n } = useTranslation();
  const isEs = i18n.language.startsWith("es");
  const [profile, setProfile] = useState(FALLBACK);

  useSEO({
    title: isEs ? "Contacto | Iron Transformation" : "Contact | Iron Transformation",
    description: isEs
      ? "Habla con Iron Transformation sobre tu portón, puerta, barandal o proyecto de hierro personalizado."
      : "Talk with Iron Transformation about your custom gate, door, railing, or architectural ironwork project.",
    canonical: "https://irontransformation.com/contact",
  });

  useEffect(() => {
    fetch(`${BASE}/api/seo/business-profile`)
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => data && setProfile((current) => ({ ...current, ...data })))
      .catch(() => undefined);
  }, []);

  const phone = profile.businessPhone.replace(/[^\d+]/g, "");

  return (
    <div className="bg-background text-foreground">
      <section className="border-b border-border bg-card px-6 pb-16 pt-36 md:px-12 md:pb-24">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-primary">
              {isEs ? "Contacto" : "Contact"}
            </p>
            <h1 className="mt-5 max-w-3xl font-display text-5xl font-bold uppercase leading-[0.92] tracking-tight md:text-7xl">
              {isEs ? "Hablemos de tu proyecto." : "Let's talk about your project."}
            </h1>
            <p className="mt-7 max-w-xl text-base leading-7 text-muted-foreground">
              {isEs
                ? "Llámanos o envíanos una idea. Te ayudamos a definir el siguiente paso sin compromiso."
                : "Call the studio or send an idea. We will help you define the next step without pressure."}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <a
                href={`tel:${phone}`}
                onClick={() => trackEvent("phone_click", { page_source: "contact", placement: "hero" })}
                className="inline-flex min-h-12 items-center justify-center gap-2 bg-primary px-6 text-xs font-bold uppercase tracking-widest text-primary-foreground"
              >
                <Phone className="h-4 w-4" /> {isEs ? "Llamar al estudio" : "Call the studio"}
              </a>
              <Link href="/quote" className="inline-flex min-h-12 items-center justify-center gap-2 border border-primary px-6 text-xs font-bold uppercase tracking-widest text-primary">
                {isEs ? "Obtén una cotización gratis" : "Get my free quote"} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <a href={`tel:${phone}`} className="border border-border bg-background p-5 transition-colors hover:border-primary">
              <Phone className="h-5 w-5 text-primary" />
              <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{isEs ? "Teléfono" : "Phone"}</p>
              <p className="mt-1 text-lg font-semibold">{profile.businessPhone}</p>
            </a>
            <a href={`mailto:${profile.email}`} className="border border-border bg-background p-5 transition-colors hover:border-primary">
              <Mail className="h-5 w-5 text-primary" />
              <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Email</p>
              <p className="mt-1 break-all text-lg font-semibold">{profile.email}</p>
            </a>
            {profile.licenseNumber ? (
              <div className="border border-border bg-background p-5">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {isEs ? "Licencia" : "License"}
                </p>
                <p className="mt-1 text-lg font-semibold">{profile.licenseNumber}</p>
              </div>
            ) : null}
            {profile.googleReviewsUrl && profile.googleReviewsRating && profile.googleReviewsCount ? (
              <a
                href={profile.googleReviewsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="border border-border bg-background p-5 transition-colors hover:border-primary"
              >
                <Star className="h-5 w-5 fill-primary text-primary" />
                <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  {isEs ? "Reseñas verificadas" : "Verified reviews"}
                </p>
                <p className="mt-1 text-lg font-semibold">
                  {profile.googleReviewsRating}/5 · {profile.googleReviewsCount}
                </p>
                <span className="mt-2 inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-primary">
                  Google <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            ) : null}
          </div>
        </div>
      </section>
      <section className="px-6 py-16 md:px-12 md:py-24">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-3">
          {[
            { icon: MapPin, label: isEs ? "Taller y cobertura" : "Studio and coverage", value: `${profile.businessAddress} · ${isEs ? SERVICE_AREA_SUMMARY_ES : SERVICE_AREA_SUMMARY_EN}` },
            {
              icon: Clock3,
              label: isEs ? "Atención general" : "General hours",
              value: profile.businessHours,
              secondary: isEs ? "Las visitas al sitio se coordinan de lunes a viernes, con cita." : "On-site visits are scheduled by appointment on weekdays.",
            },
            { icon: ArrowRight, label: isEs ? "¿Listo para avanzar?" : "Ready to move forward?", value: isEs ? "Comienza con una cotización guiada." : "Start with a guided quote." },
          ].map(({ icon: Icon, label, value, secondary }) => (
            <div key={label} className="border-t border-primary pt-5">
              <Icon className="h-5 w-5 text-primary" />
              <p className="mt-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
              <p className="mt-2 text-sm leading-6">{value}</p>
              {secondary && <p className="mt-2 text-xs leading-5 text-muted-foreground">{secondary}</p>}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}