import { Link } from "wouter";
import { ArrowRight, HelpCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSEO } from "@/hooks/useSEO";
import { useFaqSchema } from "@/hooks/useFaqSchema";
import { HELP_ANSWERS, HELP_INTRO } from "@/seo/answerContent";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/accordion";

export default function Help() {
  const { t, i18n } = useTranslation();
  const language = i18n.language.startsWith("es") ? "es" : "en";

  useSEO({
    title: t("help.title", "Help & Questions"),
    description: language === "es"
      ? "Respuestas sobre portones, puertas, barandales, cotizaciones, instalación y zonas de servicio de Iron Transformation en Florida."
      : "Answers about custom iron gates, doors, railings, estimates, installation, and Iron Transformation's Florida service area.",
    canonical: "https://irontransformation.com/help",
  });

  const faqs = HELP_ANSWERS[language];
  useFaqSchema(faqs, language, "/help");

  return (
    <div className="min-h-screen bg-background">
      <section className="relative overflow-hidden border-b border-border bg-card pt-36 md:pt-44 pb-16 md:pb-24">
        <div className="container mx-auto px-6 md:px-12">
          <div className="max-w-3xl">
            <div className="mb-6 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-primary">
              <HelpCircle className="h-4 w-4" />
              {t("help.title")}
            </div>
            <h1 className="font-display text-5xl font-bold uppercase leading-[0.92] tracking-tighter md:text-7xl">
              {t("help.title")}
            </h1>
            <p className="mt-8 max-w-xl text-lg font-light leading-relaxed text-muted-foreground md:text-xl">
              {HELP_INTRO[language]}
            </p>
          </div>
        </div>
      </section>

      <section className="py-20 md:py-32">
        <div className="container mx-auto px-6 md:px-12">
          <div className="max-w-4xl mx-auto">
            <Accordion type="single" collapsible className="w-full">
              {faqs.map((faq, index) => (
                <AccordionItem key={index} value={`item-${index}`} className="border-b border-border">
                  <AccordionTrigger className="text-left font-display text-xl md:text-2xl uppercase tracking-wider py-6 md:py-8 hover:text-primary transition-colors hover:no-underline">
                    {faq.question}
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground text-lg leading-relaxed pb-8 md:pb-10 font-light">
                    {faq.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card py-28 md:py-36">
        <div className="container mx-auto flex max-w-4xl flex-col items-center px-6 text-center md:px-12">
          <div className="mb-8 h-1 w-16 bg-primary" />
          <h2 className="font-display text-4xl font-bold uppercase leading-[0.95] tracking-tighter md:text-6xl">
            {t("help.cta_title")}
          </h2>
          <p className="mt-6 max-w-2xl text-lg font-light leading-relaxed text-muted-foreground">
            {t("help.cta_text")}
          </p>
          <Link href="/quote" className="mt-10 inline-flex w-full sm:w-auto">
            <span className="inline-flex h-16 w-full items-center justify-center gap-3 bg-primary px-10 text-sm font-bold uppercase tracking-widest text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto">
              {t("help.cta_button")}
              <ArrowRight className="h-5 w-5" />
            </span>
          </Link>
        </div>
      </section>
    </div>
  );
}
