import { useGetAnalyticsSummary } from "@workspace/api-client-react";
import { BarChart3, Eye, FileText, MessageCircle, MessageSquare, Phone, Send } from "lucide-react";

const METRICS = [
  { key: "quote_submitted", label: "Cotizaciones enviadas", icon: Send, color: "text-green-500" },
  { key: "quote_started", label: "Cotizaciones iniciadas", icon: FileText, color: "text-primary" },
  { key: "phone_click", label: "Clics en el teléfono", icon: Phone, color: "text-blue-400" },
  { key: "sms_click", label: "Clics en SMS", icon: MessageSquare, color: "text-cyan-400" },
  { key: "whatsapp_click", label: "Clics en WhatsApp", icon: MessageCircle, color: "text-[#25D366]" },
  { key: "portfolio_view", label: "Vistas del portafolio", icon: Eye, color: "text-violet-400" },
  { key: "page_view", label: "Vistas de página", icon: BarChart3, color: "text-muted-foreground" },
] as const;

export default function AdminAnalytics() {
  const { data, isLoading, isError } = useGetAnalyticsSummary();
  const summary = (data ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Analítica de conversiones</h1>
        <p className="text-muted-foreground">Acciones públicas registradas durante los últimos 30 días.</p>
      </div>

      {isError ? (
        <div className="border border-destructive/30 bg-destructive/10 p-6 text-destructive">
          La analítica solo está disponible para administradores autenticados.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {METRICS.map(({ key, label, icon: Icon, color }) => (
            <div key={key} className="bg-card border border-border p-6">
              <Icon className={`w-5 h-5 mb-5 ${color}`} />
              <div className={`text-4xl font-display font-bold ${color}`}>
                {isLoading ? "—" : Number(summary[key] ?? 0).toLocaleString()}
              </div>
              <div className="text-xs uppercase tracking-widest text-muted-foreground mt-2">{label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-card border border-border p-6">
        <h2 className="text-sm uppercase tracking-widest font-bold mb-4">Conversión de cotizaciones</h2>
        <p className="text-muted-foreground text-sm">
          {Number(summary.quote_started ?? 0) > 0
            ? `${Math.round((Number(summary.quote_submitted ?? 0) / Number(summary.quote_started)) * 100)}% de las cotizaciones iniciadas se enviaron.`
            : "Cuando los visitantes empiecen el formulario de cotización, aquí aparecerá la tasa de conversión."}
        </p>
      </div>
    </div>
  );
}