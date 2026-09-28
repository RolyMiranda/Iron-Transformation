import { useTranslation } from "react-i18next";
import {
  QuoteAppointmentFollowUp,
  type QuoteAppointmentSelection,
} from "@/components/QuoteAppointmentChoice";

export type QuoteSubmissionSummaryItem = {
  label: string;
  value?: string | number | null;
};

export type QuoteSubmissionSummaryImage = {
  src: string;
  alt: string;
};

export function QuoteSubmissionSummary({
  items,
  images = [],
  appointmentSelection,
  className = "",
}: {
  items: QuoteSubmissionSummaryItem[];
  images?: QuoteSubmissionSummaryImage[];
  appointmentSelection?: QuoteAppointmentSelection | null;
  className?: string;
}) {
  const { i18n } = useTranslation();
  const isSpanish = i18n.language.toLowerCase().startsWith("es");
  const visibleItems = items.filter((item) => String(item.value ?? "").trim().length > 0);
  const visibleImages = images
    .filter((image) => image.src.trim().length > 0)
    .filter((image, index, list) => list.findIndex((candidate) => candidate.src === image.src) === index);

  return (
    <section
      data-session-replay-block="true"
      className={`border border-border bg-card p-4 text-left sm:p-5 ${className}`}
      aria-label={isSpanish ? "Resumen de la cotización enviada" : "Submitted quote summary"}
    >
      <h2 className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
        {isSpanish ? "Datos enviados" : "Details you sent"}
      </h2>

      {visibleItems.length > 0 && (
        <dl className="mt-4 grid gap-x-5 gap-y-3 sm:grid-cols-2">
          {visibleItems.map((item) => (
            <div key={`${item.label}-${item.value}`} className="min-w-0">
              <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                {item.label}
              </dt>
              <dd className="mt-1 break-words whitespace-pre-wrap text-sm leading-5 text-foreground">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {visibleImages.length > 0 && (
        <div className="mt-5 border-t border-border pt-4">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
            {isSpanish ? "Imágenes de referencia adjuntas" : "Attached reference images"}
          </h3>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {visibleImages.map((image) => (
              <figure key={image.src} className="min-w-0 overflow-hidden border border-border bg-background">
                <img
                  src={image.src}
                  alt={image.alt}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] w-full object-cover"
                />
                <figcaption className="truncate px-2 py-1.5 text-[10px] text-muted-foreground">
                  {image.alt}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      {appointmentSelection && (
        <QuoteAppointmentFollowUp selection={appointmentSelection} className="mt-5" />
      )}
    </section>
  );
}