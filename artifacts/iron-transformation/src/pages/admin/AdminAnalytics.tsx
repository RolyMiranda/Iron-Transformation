import { useGetAnalyticsSummary } from "@workspace/api-client-react";
import { BarChart3, Eye, FileText, MessageCircle, MessageSquare, Phone, Send } from "lucide-react";

const METRICS = [
  { key: "quote_submitted", label: "Quote submissions", icon: Send, color: "text-green-500" },
  { key: "quote_started", label: "Quote starts", icon: FileText, color: "text-primary" },
  { key: "phone_click", label: "Phone clicks", icon: Phone, color: "text-blue-400" },
  { key: "sms_click", label: "SMS clicks", icon: MessageSquare, color: "text-cyan-400" },
  { key: "whatsapp_click", label: "WhatsApp clicks", icon: MessageCircle, color: "text-[#25D366]" },
  { key: "portfolio_view", label: "Portfolio views", icon: Eye, color: "text-violet-400" },
  { key: "page_view", label: "Page views", icon: BarChart3, color: "text-muted-foreground" },
] as const;

export default function AdminAnalytics() {
  const { data, isLoading, isError } = useGetAnalyticsSummary();
  const summary = (data ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Conversion Analytics</h1>
        <p className="text-muted-foreground">Public actions recorded during the last 30 days.</p>
      </div>

      {isError ? (
        <div className="border border-destructive/30 bg-destructive/10 p-6 text-destructive">
          Analytics are only available to authenticated administrators.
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
        <h2 className="text-sm uppercase tracking-widest font-bold mb-4">Quote conversion</h2>
        <p className="text-muted-foreground text-sm">
          {Number(summary.quote_started ?? 0) > 0
            ? `${Math.round((Number(summary.quote_submitted ?? 0) / Number(summary.quote_started)) * 100)}% of quote starts became submissions.`
            : "Once visitors start the quote flow, the conversion rate will appear here."}
        </p>
      </div>
    </div>
  );
}