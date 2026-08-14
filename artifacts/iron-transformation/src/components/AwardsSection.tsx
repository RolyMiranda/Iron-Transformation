import { useState } from "react";
import { Award, Maximize2, X } from "lucide-react";
import { useTranslation } from "react-i18next";

type AwardItem = {
  year: string;
  image: string;
  titleKey: string;
  descriptionKey: string;
  altKey: string;
};

const AWARDS: AwardItem[] = [
  {
    year: "2018",
    image: "/images/award-2018.png",
    titleKey: "awards.best_of_pinellas",
    descriptionKey: "awards.award_2018_desc",
    altKey: "awards.award_2018_alt",
  },
  {
    year: "2023",
    image: "/images/award-2023.png",
    titleKey: "awards.best_of_pinellas",
    descriptionKey: "awards.award_2023_desc",
    altKey: "awards.award_2023_alt",
  },
  {
    year: "2024",
    image: "/images/award-2024.png",
    titleKey: "awards.best_of_pinellas",
    descriptionKey: "awards.award_2024_desc",
    altKey: "awards.award_2024_alt",
  },
];

interface AwardsSectionProps {
  compact?: boolean;
}

export default function AwardsSection({ compact = false }: AwardsSectionProps) {
  const { t } = useTranslation();
  const [selectedAward, setSelectedAward] = useState<AwardItem | null>(null);

  return (
    <>
      <section
        aria-labelledby={compact ? "home-awards-title" : "portfolio-awards-title"}
        className={compact ? "border-y border-border bg-card py-16" : "border-y border-border bg-card py-24 md:py-32"}
      >
        <div className="container mx-auto px-6 md:px-12">
          <div className={`flex flex-col ${compact ? "md:flex-row md:items-end md:justify-between gap-8" : "items-center text-center"} mb-10`}>
            <div className={compact ? "max-w-xl" : "max-w-2xl"}>
              <div className="mb-4 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
                <Award className="h-4 w-4" />
                {t("awards.eyebrow")}
              </div>
              <h2
                id={compact ? "home-awards-title" : "portfolio-awards-title"}
                className={`max-w-full text-balance font-display font-bold uppercase leading-[0.95] tracking-tighter ${compact ? "text-4xl md:text-5xl" : "text-4xl md:text-6xl"}`}
              >
                {t("awards.title")}
              </h2>
              <p className={`mt-4 text-muted-foreground ${compact ? "max-w-xl text-base" : "mx-auto max-w-2xl text-lg"}`}>
                {t("awards.subtitle")}
              </p>
            </div>
            {compact && (
              <p className="max-w-xs text-xs uppercase tracking-widest text-muted-foreground md:text-right">
                {t("awards.tap_to_enlarge")}
              </p>
            )}
          </div>

          <div className={compact
            ? "flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 md:grid md:grid-cols-3 md:overflow-visible md:pb-0"
            : "grid grid-cols-1 gap-6 md:grid-cols-3"
          }>
            {AWARDS.map((award) => (
              <button
                key={award.year}
                type="button"
                onClick={() => setSelectedAward(award)}
                className={`group relative shrink-0 snap-start overflow-hidden border border-primary/35 bg-[#F3EEE6] text-left shadow-[0_10px_30px_rgba(80,63,38,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-primary hover:shadow-[0_16px_40px_rgba(80,63,38,0.2)] ${compact ? "w-[78vw] max-w-[320px] md:w-auto md:max-w-none" : ""}`}
                aria-label={`${t(award.titleKey)} ${award.year}. ${t("awards.tap_to_enlarge")}`}
              >
                <div className="relative aspect-square overflow-hidden">
                  <img
                    src={award.image}
                    alt={t(award.altKey)}
                    className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                    loading={compact ? "lazy" : "eager"}
                    decoding="async"
                    width={720}
                    height={720}
                  />
                  <div className="absolute inset-0 bg-charcoal/0 transition-colors group-hover:bg-black/10" />
                  <span className="absolute right-4 top-4 flex items-center gap-2 bg-background/90 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-foreground opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                    <Maximize2 className="h-3.5 w-3.5 text-primary" />
                    {t("awards.view")}
                  </span>
                </div>
                <div className="flex items-start justify-between gap-4 border-t border-primary/20 px-5 py-4">
                  <div>
                    <h3 className="font-display text-xl font-bold uppercase tracking-tight text-foreground">
                      {t(award.titleKey)}
                    </h3>
                    <p className="mt-1 text-xs uppercase tracking-widest text-muted-foreground">
                      {t(award.descriptionKey)}
                    </p>
                  </div>
                  <span className="font-display text-3xl font-bold leading-none text-primary">{award.year}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {selectedAward && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${t(selectedAward.titleKey)} ${selectedAward.year}`}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setSelectedAward(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-3xl overflow-auto border border-primary/50 bg-[#F3EEE6] p-3 shadow-2xl md:p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedAward(null)}
              className="absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center bg-background/90 text-foreground shadow-md transition-colors hover:bg-primary hover:text-primary-foreground"
              aria-label={t("awards.close")}
            >
              <X className="h-5 w-5" />
            </button>
            <img src={selectedAward.image} alt={t(selectedAward.altKey)} width={1200} height={1200} decoding="async" className="w-full object-contain" />
            <div className="flex items-center justify-between gap-4 border-t border-primary/20 px-2 pb-1 pt-4">
              <div>
                <h3 className="font-display text-2xl font-bold uppercase">{t(selectedAward.titleKey)}</h3>
                <p className="mt-1 text-sm uppercase tracking-widest text-muted-foreground">{t(selectedAward.descriptionKey)}</p>
              </div>
              <span className="font-display text-4xl font-bold text-primary">{selectedAward.year}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}