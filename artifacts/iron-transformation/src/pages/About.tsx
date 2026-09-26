import { Link } from "wouter";
import {
  ArrowRight,
  CheckCircle2,
  Hammer,
  MapPin,
  Ruler,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import AwardsSection from "@/components/AwardsSection";
import { ImagePreview } from "@/components/ImagePreview";

const workshopImage = "/images/gate-entrance-01.jpg";
const railingImage = "/images/railing-staircase-01.jpg";
const detailImage = "/images/railing-detail-01.jpg";

export default function About() {
  const { t } = useTranslation();

  useSEO({
    title: "About Iron Transformation – Custom Ironwork in Clearwater, FL",
    description:
      "Learn about Iron Transformation, a Clearwater custom ironwork studio creating handcrafted railings, gates, doors, fences, and architectural metalwork for Tampa Bay and selected Florida service areas.",
    canonical: "https://irontransformation.com/about",
  });

  const stats = [
    ["10+", t("about.stat_years")],
    ["1.5k+", t("about.stat_clients")],
    ["2.5k+", t("about.stat_projects")],
    ["15+", t("about.stat_cities")],
  ];

  const values = [
    { icon: Hammer, title: t("about.value_craft_title"), text: t("about.value_craft_text") },
    { icon: Ruler, title: t("about.value_custom_title"), text: t("about.value_custom_text") },
    { icon: ShieldCheck, title: t("about.value_durable_title"), text: t("about.value_durable_text") },
  ];

  const materials = [
    t("about.material_iron"),
    t("about.material_aluminum"),
    t("about.material_steel"),
  ];

  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden border-b border-border bg-card pt-36 md:pt-44">
        <div className="container mx-auto grid grid-cols-1 items-end gap-12 px-6 md:px-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div className="relative z-10 pb-16 md:pb-24">
            <div className="mb-6 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
              <Sparkles className="h-4 w-4" />
              {t("about.eyebrow")}
            </div>
            <h1 className="max-w-3xl font-display text-5xl font-bold uppercase leading-[0.92] tracking-tighter md:text-7xl">
              {t("about.hero_title_1")}
              <br />
              <span className="text-primary">{t("about.hero_title_2")}</span>
            </h1>
            <p className="mt-8 max-w-xl text-lg font-light leading-relaxed text-muted-foreground md:text-xl">
              {t("about.hero_subtitle")}
            </p>
            <div className="mt-9 flex flex-col gap-4 sm:flex-row">
              <Link href="/quote" className="inline-flex">
                <span className="inline-flex h-14 w-full items-center justify-center gap-2 bg-primary px-8 text-sm font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto">
                  {t("about.hero_cta")}
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
              <Link href="/portfolio" className="inline-flex">
                <span className="inline-flex h-14 w-full items-center justify-center gap-2 border border-border px-8 text-sm font-bold uppercase tracking-widest transition-colors hover:border-primary hover:text-primary sm:w-auto">
                  {t("about.hero_work")}
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </div>

          <div className="relative min-h-[360px] overflow-hidden border-l border-t border-primary/40 md:min-h-[520px]">
            <ImagePreview
              src={workshopImage}
              alt={t("about.hero_image_alt")}
              className="absolute inset-0 z-10 h-full w-full"
              imageClassName="grayscale-[15%]"
              onTriggerClick={(event) => {
                event.stopPropagation();
              }}
            />
            <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-background/85 via-transparent to-transparent" />
            <div className="absolute bottom-6 left-6 border border-primary/50 bg-background/90 px-5 py-4 backdrop-blur-sm">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
                <MapPin className="h-3.5 w-3.5" />
                {t("about.location")}
              </div>
              <p className="mt-2 font-display text-xl font-bold uppercase">{t("about.workshop_label")}</p>
            </div>
            <div className="absolute -bottom-1 -right-1 h-20 w-20 border-b-4 border-r-4 border-primary" />
          </div>
        </div>
      </section>

      <section className="border-b border-border bg-background py-10">
        <div className="container mx-auto grid grid-cols-2 gap-8 px-6 md:grid-cols-4 md:px-12">
          {stats.map(([value, label]) => (
            <div key={label} className="border-l border-primary/40 pl-4">
              <div className="font-display text-3xl font-bold text-primary md:text-4xl">{value}</div>
              <div className="mt-2 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground md:text-xs">
                {label}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-24 md:py-32">
        <div className="container mx-auto grid grid-cols-1 items-center gap-14 px-6 md:px-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-24">
          <div>
            <div className="mb-5 text-xs font-bold uppercase tracking-[0.2em] text-primary">{t("about.story_eyebrow")}</div>
            <h2 className="max-w-2xl font-display text-4xl font-bold uppercase leading-[0.98] tracking-tighter md:text-6xl">
              {t("about.story_title_1")}
              <br />
              <span className="text-primary">{t("about.story_title_2")}</span>
            </h2>
            <div className="mt-8 max-w-2xl space-y-5 text-lg font-light leading-relaxed text-muted-foreground">
              <p>{t("about.story_text_1")}</p>
              <p>{t("about.story_text_2")}</p>
            </div>
            <div className="mt-8 flex items-start gap-3 border-t border-border pt-6 text-sm uppercase tracking-widest text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <span>{t("about.story_location")}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="relative col-span-2 aspect-[16/9] overflow-hidden border border-border">
              <ImagePreview src={railingImage} alt={t("about.story_image_alt")} className="h-full w-full" imageClassName="object-cover" />
            </div>
            <div className="relative aspect-square overflow-hidden border border-border">
              <ImagePreview src={detailImage} alt={t("about.detail_image_alt")} className="h-full w-full" imageClassName="object-cover" />
            </div>
            <div className="flex aspect-square flex-col justify-between border border-primary/40 bg-card p-5 md:p-7">
              <Hammer className="h-7 w-7 text-primary" />
              <p className="font-display text-xl font-bold uppercase leading-tight md:text-2xl">{t("about.story_card")}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card py-24 md:py-32">
        <div className="container mx-auto px-6 md:px-12">
          <div className="mb-14 max-w-2xl">
            <div className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-primary">{t("about.values_eyebrow")}</div>
            <h2 className="font-display text-4xl font-bold uppercase leading-[0.98] tracking-tighter md:text-6xl">
              {t("about.values_title_1")}
              <br />
              <span className="text-primary">{t("about.values_title_2")}</span>
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {values.map(({ icon: Icon, title, text }) => (
              <div key={title} className="border border-border bg-background p-7 md:p-9">
                <div className="mb-8 flex h-12 w-12 items-center justify-center bg-secondary text-primary">
                  <Icon className="h-6 w-6" />
                </div>
                <h3 className="font-display text-2xl font-bold uppercase tracking-tight">{title}</h3>
                <p className="mt-4 leading-relaxed text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 md:py-32">
        <div className="container mx-auto grid grid-cols-1 gap-14 px-6 md:px-12 lg:grid-cols-[0.75fr_1.25fr] lg:gap-24">
          <div>
            <div className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-primary">{t("about.expertise_eyebrow")}</div>
            <h2 className="font-display text-4xl font-bold uppercase leading-[0.98] tracking-tighter md:text-6xl">
              {t("about.expertise_title_1")}
              <br />
              <span className="text-primary">{t("about.expertise_title_2")}</span>
            </h2>
            <p className="mt-6 max-w-md text-lg font-light leading-relaxed text-muted-foreground">{t("about.expertise_subtitle")}</p>
          </div>
          <div className="grid grid-cols-1 gap-8 border-y border-border py-2">
            {[
              ["about.expertise_doors", "about.expertise_doors_text"],
              ["about.expertise_fences", "about.expertise_fences_text"],
              ["about.expertise_railings", "about.expertise_railings_text"],
              ["about.expertise_gates", "about.expertise_gates_text"],
            ].map(([titleKey, textKey], index) => (
              <div key={titleKey} className="flex gap-5 border-b border-border py-7 last:border-b-0">
                <span className="font-display text-2xl font-bold text-primary/50">0{index + 1}</span>
                <div>
                  <h3 className="font-display text-2xl font-bold uppercase">{t(titleKey)}</h3>
                  <p className="mt-2 max-w-xl leading-relaxed text-muted-foreground">{t(textKey)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card py-20">
        <div className="container mx-auto flex flex-col gap-10 px-6 md:flex-row md:items-center md:justify-between md:px-12">
          <div>
            <div className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-primary">{t("about.materials_eyebrow")}</div>
            <h2 className="font-display text-3xl font-bold uppercase md:text-5xl">{t("about.materials_title")}</h2>
            <p className="mt-4 max-w-xl text-muted-foreground">{t("about.materials_subtitle")}</p>
          </div>
          <div className="flex flex-wrap gap-3 md:max-w-sm md:justify-end">
            {materials.map((material) => (
              <span key={material} className="inline-flex items-center gap-2 border border-primary/40 bg-background px-4 py-3 text-xs font-bold uppercase tracking-widest">
                <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                {material}
              </span>
            ))}
          </div>
        </div>
      </section>

      <AwardsSection />

      <section className="relative overflow-hidden bg-background py-28 md:py-36">
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center opacity-[0.04]">
          <span className="whitespace-nowrap font-display text-[18vw] font-bold uppercase tracking-tighter">Ironwork</span>
        </div>
        <div className="container relative z-10 mx-auto flex max-w-4xl flex-col items-center px-6 text-center md:px-12">
          <div className="mb-8 h-1 w-16 bg-primary" />
          <h2 className="font-display text-5xl font-bold uppercase leading-[0.95] tracking-tighter md:text-7xl">
            {t("about.cta_title_1")}
            <br />
            <span className="text-muted-foreground">{t("about.cta_title_2")}</span>
          </h2>
          <p className="mt-8 max-w-2xl text-lg font-light leading-relaxed text-muted-foreground">{t("about.cta_subtitle")}</p>
          <Link href="/quote" className="mt-10 inline-flex w-full sm:w-auto">
            <span className="inline-flex h-16 w-full items-center justify-center gap-3 bg-primary px-10 text-sm font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto">
              {t("about.cta_button")}
              <ArrowRight className="h-5 w-5" />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}