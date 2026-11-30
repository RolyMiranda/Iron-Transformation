import { CalendarDays, MapPin, Printer, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

export interface PickupTicketItem {
  name: string;
  category?: string | null;
  quantity: number;
  unitPrice?: number | null;
}

interface PickupTicketProps {
  orderNumber: string;
  customerName: string;
  customerEmail?: string | null;
  items: PickupTicketItem[];
  total: number;
  createdAt?: string | null;
  pickupReadyAt?: string | null;
  pickupExpiresAt?: string | null;
  paymentStatus?: string | null;
}

function formatDate(value: string | null | undefined, language: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(language.startsWith("es") ? "es-US" : "en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export default function PickupTicket({
  orderNumber,
  customerName,
  customerEmail,
  items,
  total,
  createdAt,
  pickupReadyAt,
  pickupExpiresAt,
  paymentStatus,
}: PickupTicketProps) {
  const { t, i18n } = useTranslation();
  return (
    <div className="pickup-ticket w-full max-w-xl mx-auto bg-card border border-border text-left shadow-sm">
      <div className="p-6 md:p-8 border-b-2 border-dashed border-border">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.25em] font-bold text-primary">Iron Transformation</p>
            <h2 className="font-display text-3xl font-bold uppercase tracking-tight mt-2">{t("checkout.pickup_ticket_title")}</h2>
            <p className="text-xs text-muted-foreground uppercase tracking-widest mt-2">{t("checkout.pickup_ticket_subtitle")}</p>
          </div>
          <Store className="w-8 h-8 text-primary shrink-0" />
        </div>

        <div className="grid grid-cols-2 gap-4 mt-8">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_ticket_number")}</p>
            <p className="font-mono font-bold text-primary text-lg mt-1">{orderNumber}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_ticket_date")}</p>
            <p className="font-bold mt-1 inline-flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-primary" />{formatDate(createdAt, i18n.language)}</p>
          </div>
        </div>
      </div>

      <div className="p-6 md:p-8 space-y-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_ticket_customer")}</p>
            <p className="font-bold mt-1">{customerName}</p>
            {customerEmail && <p className="text-xs text-muted-foreground mt-1 break-all">{customerEmail}</p>}
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_ticket_location")}</p>
            <p className="font-bold mt-1 inline-flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-primary" />{t("checkout.pickup_ticket_workshop")}</p>
            <div className="mt-3 border-2 border-primary bg-primary/10 p-3">
              <p className="text-[10px] uppercase tracking-widest font-bold text-primary">{t("checkout.pickup_address_label")}</p>
              <p className="font-display font-bold mt-1">{t("checkout.pickup_address")}</p>
            </div>
          </div>
        </div>

        {(pickupReadyAt || pickupExpiresAt) && (
          <div className="grid sm:grid-cols-2 gap-4 border-y border-border py-4">
            {pickupReadyAt && (
              <div>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_estimated_date")}</p>
                <p className="font-bold mt-1">{formatDate(pickupReadyAt, i18n.language)}</p>
              </div>
            )}
            {pickupExpiresAt && (
              <div>
                <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_expiration_date")}</p>
                <p className="font-bold mt-1">{formatDate(pickupExpiresAt, i18n.language)}</p>
              </div>
            )}
          </div>
        )}

        <div className="border-y border-border py-4">
          <div className="grid grid-cols-[1fr_auto_auto] gap-4 text-[10px] uppercase tracking-widest text-muted-foreground pb-3">
            <span>{t("checkout.pickup_ticket_item")}</span><span>{t("checkout.pickup_ticket_quantity")}</span><span>{t("checkout.pickup_ticket_total")}</span>
          </div>
          <div className="space-y-3">
            {items.map((item, index) => (
              <div key={`${item.name}-${index}`} className="grid grid-cols-[1fr_auto_auto] gap-4 items-start text-sm">
                <div>
                  <p className="font-bold">{item.name}</p>
                  {item.category && <p className="text-xs text-muted-foreground mt-1">{item.category}</p>}
                </div>
                <span className="font-mono">{item.quantity}</span>
                <span className="font-bold text-right">{item.unitPrice == null ? "—" : `$${(item.unitPrice * item.quantity).toFixed(2)}`}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_ticket_payment_status")}</p>
            <p className="font-bold text-primary uppercase tracking-widest text-sm mt-1">
              {paymentStatus === "paid" ? t("checkout.pickup_ticket_paid") : t("checkout.pickup_ticket_pay_at_pickup")}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{t("checkout.pickup_ticket_total")}</p>
            <p className="font-display text-3xl font-bold mt-1">${total.toFixed(2)}</p>
          </div>
        </div>

        <div className="bg-primary/10 border border-primary/30 p-4 text-sm">
          <p className="font-bold uppercase tracking-widest text-xs text-primary">{t("checkout.pickup_ticket_present_title")}</p>
          <p className="text-muted-foreground mt-2">{t("checkout.pickup_ticket_present_description")}</p>
        </div>

        <Button type="button" onClick={() => window.print()} variant="outline" className="no-print w-full h-12 rounded-none border-border uppercase tracking-widest text-xs font-bold">
          <Printer className="w-4 h-4 mr-2" /> {t("checkout.pickup_ticket_print")}
        </Button>
      </div>
    </div>
  );
}