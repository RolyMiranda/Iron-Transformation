import { Fragment, useState } from "react";
import { useListQuotes, useUpdateQuote, type Quote } from "@workspace/api-client-react";
import { Image as ImageIcon, MessageSquare, ChevronDown, ChevronUp } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

type QuoteChatMessage = NonNullable<Quote["chatHistory"]>[number];

const statusLabels: Record<string, string> = {
  "chat-lead": "Lead de Laura",
  pending: "Pendiente",
  reviewed: "Revisada",
  accepted: "Aceptada",
  rejected: "Rechazada",
};

function QuoteDetails({ quote }: { quote: Quote }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div>
        <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-primary">Detalle de la solicitud</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Servicio</dt><dd className="mt-1 font-semibold">{quote.projectType || "—"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Estilo</dt><dd className="mt-1">{quote.style || "—"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Material</dt><dd className="mt-1">{quote.material || "—"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Acabado</dt><dd className="mt-1">{quote.finish || "—"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Ancho</dt><dd className="mt-1">{quote.width != null ? `${quote.width} pies` : "No indicado"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Alto</dt><dd className="mt-1">{quote.height != null ? `${quote.height} pies` : "No indicado"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Secciones</dt><dd className="mt-1">{quote.sections ?? "No indicado"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Ubicación</dt><dd className="mt-1">{[quote.city, quote.zipCode].filter(Boolean).join(", ") || "No indicada"}</dd></div>
        </dl>
        {quote.notes && (
          <div className="mt-5 border-l-2 border-primary/50 pl-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Notas del cliente</p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{quote.notes}</p>
          </div>
        )}
      </div>
      <div>
        <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-primary">Contacto y seguimiento</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Nombre</dt><dd className="mt-1 font-semibold">{quote.customerName}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Email</dt><dd className="mt-1 break-all">{quote.customerEmail}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Teléfono</dt><dd className="mt-1">{quote.customerPhone || "No indicado"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Preferencia</dt><dd className="mt-1">{quote.contactPreference || "Email"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Origen</dt><dd className="mt-1">{quote.pageSource || "Formulario de cotización"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Consentimiento SMS</dt><dd className="mt-1">{quote.smsConsent ? "Sí" : "No"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Enviada</dt><dd className="mt-1">{new Date(quote.createdAt).toLocaleString("es-US")}</dd></div>
        </dl>
        {!!quote.imageUrls?.length && (
          <div className="mt-5">
            <p className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">Fotos adjuntas</p>
            <div className="flex flex-wrap gap-2">
              {quote.imageUrls.map((url, index) => (
                <a key={`${url}-${index}`} href={url} target="_blank" rel="noopener noreferrer" title={`Abrir foto ${index + 1}`}>
                  <img src={url} alt={`Foto adjunta ${index + 1}`} className="h-20 w-24 border border-border object-cover hover:border-primary" />
                </a>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function QuoteChatHistory({ quote, history }: { quote: Quote; history: QuoteChatMessage[] }) {
  return (
    <div className="space-y-2 overflow-y-auto pr-2">
      <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-blue-400">
        Historial de chat de Laura — {quote.customerName}
      </p>
      {history.map((msg, idx) => (
        <div key={idx} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
          <div className={`max-w-[85%] whitespace-pre-wrap rounded-none border px-3 py-2 text-xs ${
            msg.role === "user"
              ? "border-primary/30 bg-primary/20 text-foreground"
              : "border-border bg-card text-muted-foreground"
          }`}>
            <span className={`mb-1 block text-[9px] font-bold uppercase tracking-widest ${msg.role === "user" ? "text-primary" : "text-blue-400"}`}>
              {msg.role === "user" ? quote.customerName : "Laura"}
            </span>
            {msg.content}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AdminQuotes() {
  const [statusFilter, setStatusFilter] = useState<string>("");
  const { data: quotes, isLoading } = useListQuotes({ status: statusFilter || undefined });
  const updateQuote = useUpdateQuote();
  const queryClient = useQueryClient();
  const [expandedChat, setExpandedChat] = useState<number | null>(null);
  const [expandedQuote, setExpandedQuote] = useState<number | null>(null);

  const handleStatusChange = (id: number, newStatus: string) => {
    updateQuote.mutate(
      { id, data: { status: newStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
          queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
        },
      }
    );
  };

  const statusColor = (s: string) => {
    if (s === "pending")    return "bg-yellow-500/10 text-yellow-500";
    if (s === "accepted")   return "bg-green-500/10 text-green-500";
    if (s === "rejected")   return "bg-destructive/10 text-destructive";
    if (s === "chat-lead")  return "bg-blue-500/10 text-blue-400";
    return "bg-primary/10 text-primary";
  };

  // chat-lead quotes sorted first so admin sees new Laura leads at the top
  const sorted = quotes
    ? [...quotes].sort((a, b) => {
        if (a.status === "chat-lead" && b.status !== "chat-lead") return -1;
        if (b.status === "chat-lead" && a.status !== "chat-lead") return 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Solicitudes de cotización</h1>
          <p className="text-muted-foreground">Administra las consultas entrantes de herrería personalizada.</p>
        </div>
      </div>

      <div className="bg-card border border-border">
        <div className="p-4 border-b border-border flex items-center justify-between gap-4">
          <div className="flex gap-4">
            <select
              className="h-10 px-3 bg-background border border-border rounded-none text-xs font-bold uppercase tracking-widest outline-none"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filtrar cotizaciones por estado"
              data-testid="select-quotes-status-filter"
            >
              <option value="">Todos los estados</option>
              <option value="chat-lead">Leads de Laura</option>
              <option value="pending">Pendiente</option>
              <option value="reviewed">Revisada</option>
              <option value="accepted">Aceptada</option>
              <option value="rejected">Rechazada</option>
            </select>
          </div>
        </div>

        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Cliente</th>
                <th className="px-6 py-4 font-bold">Información del proyecto</th>
                <th className="px-6 py-4 font-bold">Valor estimado</th>
                <th className="px-6 py-4 font-bold">Estado</th>
                <th className="px-6 py-4 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">Cargando cotizaciones...</td></tr>
              ) : sorted.length === 0 ? (
                <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground">No se encontraron cotizaciones.</td></tr>
              ) : (
                sorted.map(quote => {
                  const history = quote.chatHistory ?? [];
                  const isExpanded = expandedChat === quote.id;
                  const isDetailsExpanded = expandedQuote === quote.id;
                  return (
                    <Fragment key={quote.id}>
                      <tr key={quote.id} className="hover:bg-secondary/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-bold">{quote.customerName}</div>
                          <div className="text-xs text-muted-foreground">{quote.customerEmail}</div>
                          {quote.customerPhone && <div className="text-xs text-muted-foreground">{quote.customerPhone}</div>}
                          {(quote.city || quote.zipCode) && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([quote.city, quote.zipCode].filter(Boolean).join(", "))}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block text-xs text-primary/70 hover:underline"
                               title="Abrir la ubicación del cliente en Google Maps"
                            >
                              {[quote.city, quote.zipCode].filter(Boolean).join(", ")}
                            </a>
                          )}
                          <div className="text-[10px] text-muted-foreground/50 mt-1">
                            {new Date(quote.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </td>
                        <td
                          className="cursor-pointer px-6 py-4"
                          onClick={() => setExpandedQuote(isDetailsExpanded ? null : quote.id)}
                          title={isDetailsExpanded ? "Ocultar ficha de la cotización" : "Abrir ficha de la cotización"}
                        >
                          <div className="font-bold uppercase tracking-widest text-[10px] text-primary">{quote.projectType}</div>
                          <div className="text-muted-foreground">{quote.style} • {quote.material}</div>
                          {quote.width && quote.height && (
                            <div className="text-xs text-muted-foreground mt-1">Dimensiones: {quote.width}' x {quote.height}' ({quote.sections} secciones)</div>
                          )}
                          {quote.notes && (
                            <div className="text-xs text-muted-foreground mt-1 line-clamp-2 max-w-xs">{quote.notes}</div>
                          )}
                          {!!quote.imageUrls?.length && (
                            <div className="flex items-center gap-1 text-xs text-primary mt-2">
                               <ImageIcon className="w-3 h-3" /> {quote.imageUrls.length} foto{quote.imageUrls.length === 1 ? "" : "s"}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              setExpandedQuote(isDetailsExpanded ? null : quote.id);
                            }}
                            className="mt-3 text-xs font-bold uppercase tracking-widest text-primary hover:underline"
                          >
                            {isDetailsExpanded ? "Ocultar ficha" : "Abrir ficha completa"}
                          </button>
                          {history && history.length > 0 && (
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                setExpandedChat(isExpanded ? null : quote.id);
                              }}
                              className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300 mt-2 transition-colors"
                            >
                              <MessageSquare className="w-3 h-3" />
                               {isExpanded ? "Ocultar" : "Ver"} chat ({history.length} mensajes)
                              {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                            </button>
                          )}
                        </td>
                        <td className="px-6 py-4 font-mono">
                          {quote.estimatedMin && quote.estimatedMax
                            ? `$${quote.estimatedMin.toLocaleString()} - $${quote.estimatedMax.toLocaleString()}`
                            : "Por definir"}
                        </td>
                        <td className="px-6 py-4">
                          <select
                            value={quote.status}
                            onChange={(e) => handleStatusChange(quote.id, e.target.value)}
                            className={`text-[10px] uppercase tracking-widest font-bold px-2 py-1 outline-none border-0 ${statusColor(quote.status)}`}
                          >
                             <option value="chat-lead">Lead de Laura</option>
                             <option value="pending">Pendiente</option>
                             <option value="reviewed">Revisada</option>
                             <option value="accepted">Aceptada</option>
                             <option value="rejected">Rechazada</option>
                          </select>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex flex-col items-end gap-2">
                            {!!quote.imageUrls?.length && (
                              <div className="flex justify-end gap-1">
                                {quote.imageUrls.slice(0, 3).map((url, index) => (
                                  <a key={url} href={url} target="_blank" rel="noopener noreferrer" title={`Open photo ${index + 1}`}>
                                    <img src={url} alt={`Foto de cotización ${index + 1}`} className="w-10 h-10 object-cover border border-border hover:border-primary" />
                                  </a>
                                ))}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedQuote(isDetailsExpanded ? null : quote.id)}
                              className="text-xs font-bold uppercase tracking-widest text-primary hover:underline"
                            >
                              {isDetailsExpanded ? "Ocultar detalles" : "Ver detalles"}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isDetailsExpanded && (
                        <tr key={`${quote.id}-details`} className="bg-primary/5">
                          <td colSpan={5} className="px-6 py-6">
                            <QuoteDetails quote={quote} />
                          </td>
                        </tr>
                      )}
                      {/* Chat history inline expansion */}
                      {isExpanded && history && history.length > 0 && (
                        <tr key={`${quote.id}-chat`} className="bg-blue-500/5">
                          <td colSpan={5} className="px-6 py-4">
                            <QuoteChatHistory quote={quote} history={history} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-border sm:hidden" data-testid="mobile-quotes-list">
          {isLoading ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground" data-testid="state-mobile-quotes-loading">
              Cargando cotizaciones…
            </div>
          ) : sorted.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground" data-testid="state-mobile-quotes-empty">
              No se encontraron cotizaciones.
            </div>
          ) : (
            sorted.map((quote) => {
              const history = quote.chatHistory ?? [];
              const isExpanded = expandedChat === quote.id;
              const isDetailsExpanded = expandedQuote === quote.id;
              const location = [quote.city, quote.zipCode].filter(Boolean).join(", ");
              const dimensions = quote.width != null && quote.height != null
                ? `${quote.width}' × ${quote.height}'${quote.sections ? ` · ${quote.sections} secciones` : ""}`
                : "Dimensiones no indicadas";

              return (
                <article key={quote.id} className="p-4" data-testid={`mobile-quote-card-${quote.id}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">{quote.projectType}</p>
                      <h2 className="mt-1 truncate text-lg font-display font-bold leading-tight">{quote.customerName}</h2>
                      <p className="mt-1 truncate text-xs text-muted-foreground">{quote.style} · {quote.material}</p>
                    </div>
                    <span className={`shrink-0 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.1em] ${statusColor(quote.status)}`}>
                      {statusLabels[quote.status] ?? quote.status}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-2">
                    <div className="border border-border bg-background/50 p-3">
                      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Información del proyecto</p>
                      <p className="mt-2 text-sm font-semibold">{quote.style} · {quote.material}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{dimensions}</p>
                      {quote.notes && <p className="mt-2 line-clamp-3 text-xs leading-5 text-muted-foreground">{quote.notes}</p>}
                    </div>
                    <div className="border border-border bg-background/50 p-3">
                      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Contacto</p>
                      <p className="mt-2 break-words text-sm font-semibold">{quote.customerEmail}</p>
                      {quote.customerPhone && <p className="mt-1 text-xs text-muted-foreground">{quote.customerPhone}</p>}
                      {location ? (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 block break-words text-xs text-primary/80 underline-offset-2 hover:underline"
                          title="Abrir la ubicación del cliente en Google Maps"
                        >
                          {location}
                        </a>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">Ubicación no indicada</p>
                      )}
                    </div>
                  </div>

                  {!!quote.imageUrls?.length && (
                    <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
                      {quote.imageUrls.map((url, index) => (
                        <a key={`${url}-${index}`} href={url} target="_blank" rel="noopener noreferrer" title={`Abrir foto ${index + 1}`} className="shrink-0">
                          <img src={url} alt={`Foto de cotización ${index + 1}`} className="h-14 w-14 border border-border object-cover hover:border-primary" />
                        </a>
                      ))}
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                        {quote.imageUrls.length} foto{quote.imageUrls.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  )}

                  <div className="mt-4 grid gap-2">
                    <label className="text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                      Estado de la cotización
                      <select
                        value={quote.status}
                        onChange={(event) => handleStatusChange(quote.id, event.target.value)}
                        className={`mt-2 h-11 w-full border border-border px-3 text-xs font-bold uppercase tracking-widest outline-none ${statusColor(quote.status)}`}
                        aria-label={`Estado de la cotización de ${quote.customerName}`}
                        data-testid={`select-mobile-quote-status-${quote.id}`}
                      >
                        {Object.entries(statusLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => setExpandedQuote(isDetailsExpanded ? null : quote.id)}
                      className="flex min-h-11 w-full items-center justify-between border border-primary/40 px-3 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-primary transition-colors hover:bg-primary/[0.08]"
                      data-testid={`button-mobile-quote-details-${quote.id}`}
                    >
                      <span>{isDetailsExpanded ? "Ocultar ficha completa" : "Abrir ficha completa"}</span>
                      {isDetailsExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setExpandedChat(isExpanded ? null : quote.id)}
                        className="flex min-h-11 w-full items-center justify-between border border-border px-3 text-left text-[10px] font-bold uppercase tracking-[0.16em] text-blue-400 transition-colors hover:bg-secondary"
                        data-testid={`button-mobile-quote-chat-${quote.id}`}
                      >
                        <span>{isExpanded ? "Ocultar chat" : `Ver chat · ${history.length} mensajes`}</span>
                        {isExpanded ? <ChevronUp className="h-4 w-4" /> : <MessageSquare className="h-4 w-4" />}
                      </button>
                    )}
                  </div>

                  <div className="mt-3 text-[10px] uppercase tracking-wider text-muted-foreground/70">
                    Recibida {new Date(quote.createdAt).toLocaleDateString("es-US", { day: "numeric", month: "short", year: "numeric" })}
                  </div>

                  {isDetailsExpanded && (
                    <div className="mt-4 border-t border-border bg-primary/5 px-1 py-5" data-testid={`mobile-quote-details-${quote.id}`}>
                      <QuoteDetails quote={quote} />
                    </div>
                  )}
                  {isExpanded && history.length > 0 && (
                    <div className="mt-4 max-h-72 overflow-y-auto border-t border-border bg-blue-500/5 px-1 py-5" data-testid={`mobile-quote-chat-${quote.id}`}>
                      <QuoteChatHistory quote={quote} history={history} />
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
