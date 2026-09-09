import { useState } from "react";
import {
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  CircleAlert,
  ClipboardList,
  Clock3,
  LayoutDashboard,
  LockKeyhole,
  MoreHorizontal,
  PackageCheck,
  PanelLeft,
  Search,
  Settings2,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import "./OperationsCenter.css";

type ViewId = "hoy" | "cotizaciones" | "produccion" | "clientes" | "ajustes";

type Quote = {
  initials: string;
  client: string;
  project: string;
  place: string;
  value: string;
  status: "Nueva" | "En seguimiento" | "Lista para enviar";
  owner: string;
};

const quotes: Quote[] = [
  { initials: "CM", client: "Carlos Méndez", project: "Railing · residencia", place: "Tampa, FL", value: "$4,850", status: "Nueva", owner: "Sin asignar" },
  { initials: "LP", client: "Lucía Parker", project: "Puerta de entrada", place: "Clearwater, FL", value: "$7,200", status: "En seguimiento", owner: "María R." },
  { initials: "JW", client: "James Wilson", project: "Driveway gate", place: "Safety Harbor, FL", value: "$5,600", status: "Lista para enviar", owner: "Diego M." },
  { initials: "AR", client: "Ana Rodríguez", project: "Barandal interior", place: "Dunedin, FL", value: "$3,180", status: "En seguimiento", owner: "María R." },
];

const navItems: Array<{ id: ViewId; label: string; icon: typeof LayoutDashboard; count?: number }> = [
  { id: "hoy", label: "Hoy", icon: LayoutDashboard },
  { id: "cotizaciones", label: "Cotizaciones", icon: ClipboardList, count: 4 },
  { id: "produccion", label: "Producción", icon: Wrench },
  { id: "clientes", label: "Clientes", icon: Users },
];

function StatusPill({ status }: { status: Quote["status"] }) {
  const statusClass = status === "Nueva" ? "hot" : status === "En seguimiento" ? "pending" : "";
  return (
    <span className={`otc-status ${statusClass}`}>
      <i />
      {status}
    </span>
  );
}

function PageHeading({ view }: { view: ViewId }) {
  const copy: Record<ViewId, { eyebrow: string; title: string; description: string }> = {
    hoy: {
      eyebrow: "Martes · 24 de septiembre, 2024",
      title: "El estudio, bajo control.",
      description: "Una lectura rápida de lo que necesita una decisión hoy y de quién la tiene en sus manos.",
    },
    cotizaciones: {
      eyebrow: "Flujo comercial · 04 activas",
      title: "Cotizaciones sin perder el hilo.",
      description: "Cada oportunidad tiene un siguiente paso, una persona responsable y una fecha de respuesta.",
    },
    produccion: {
      eyebrow: "Taller · 06 proyectos en curso",
      title: "Producción que avanza.",
      description: "Del primer corte a la instalación: una vista clara de los trabajos que están moviéndose.",
    },
    clientes: {
      eyebrow: "Relaciones · 128 contactos",
      title: "Personas, no registros.",
      description: "El historial comercial del estudio, dispuesto para responder con contexto.",
    },
    ajustes: {
      eyebrow: "Configuración · acceso restringido",
      title: "Ajustes cuando hacen falta.",
      description: "Las decisiones estructurales viven aquí, separadas del trabajo diario del estudio.",
    },
  };
  const item = copy[view];
  return (
    <div className="otc-page-heading">
      <div>
        <div className="otc-eyebrow">{item.eyebrow}</div>
        <h1>{item.title}</h1>
        <p>{item.description}</p>
      </div>
      <div className="otc-date-stamp">
        <strong>Iron Transformation</strong>
        Clearwater · FL<br />
        Operaciones privadas
      </div>
    </div>
  );
}

function OperationsHome({ onNavigate, onToast }: { onNavigate: (view: ViewId) => void; onToast: (message: string) => void }) {
  const [completed, setCompleted] = useState(false);
  const [assigned, setAssigned] = useState(false);

  const completePriority = () => {
    setCompleted(true);
    onToast("Carlos Méndez pasó a seguimiento de María R.");
  };

  return (
    <div className="otc-view">
      <section className="otc-priority" aria-label="Prioridad del día">
        <div className="otc-priority-copy">
          <div className="otc-priority-icon">
            <CircleAlert size={18} strokeWidth={1.8} />
          </div>
          <div>
            <h2>{completed ? "Siguiente paso confirmado." : "Una decisión espera tu atención."}</h2>
            <p>
              {completed
                ? "La solicitud quedó asignada y el hilo está listo para continuar desde Cotizaciones."
                : "Carlos Méndez preguntó por un railing en Tampa hace 12 minutos. Aún no tiene responsable."}
            </p>
          </div>
        </div>
        <div className="otc-priority-action">
          <div>
            <strong>{completed ? "En seguimiento" : "Cotización · nueva"}</strong>
            <span>{completed ? "Responsable: María R." : "Entrada por formulario web · hoy, 09:42"}</span>
          </div>
          <button type="button" className="otc-primary-button" onClick={completePriority}>
            {completed ? "Hecho" : "Asignar ahora"}
            {completed ? <Check size={14} /> : <ChevronRight size={14} />}
          </button>
        </div>
      </section>

      <section className="otc-metrics" aria-label="Resumen de operaciones">
        <div className="otc-metric">
          <div className="otc-metric-label">Por responder <Clock3 /></div>
          <strong>04</strong>
          <p>2 vencen hoy</p>
        </div>
        <div className="otc-metric">
          <div className="otc-metric-label">En producción <Wrench /></div>
          <strong>06</strong>
          <p>1 instalación esta semana</p>
        </div>
        <div className="otc-metric">
          <div className="otc-metric-label">Valor abierto <BriefcaseBusiness /></div>
          <strong>$20.8k</strong>
          <p>vs. $17.4k el mes pasado</p>
        </div>
        <div className="otc-metric">
          <div className="otc-metric-label">Asignación <Users /></div>
          <strong>75%</strong>
          <p>{assigned ? "Todo lo urgente tiene dueño" : "1 solicitud sin dueño"}</p>
        </div>
      </section>

      <div className="otc-work-grid">
        <section className="otc-section">
          <div className="otc-section-heading">
            <h2>Trabajo que requiere movimiento</h2>
            <button type="button" onClick={() => onNavigate("cotizaciones")}>Ver las 04 cotizaciones <ChevronRight size={12} /></button>
          </div>
          <div className="otc-table">
            <div className="otc-table-head">
              <span>Cliente</span><span>Proyecto</span><span>Estado</span><span>Responsable</span><span />
            </div>
            {quotes.slice(0, 3).map((quote) => (
              <div className="otc-table-row" key={quote.client}>
                <div className="otc-client">
                  <span className="otc-avatar">{quote.initials}</span>
                  <div><b>{quote.client}</b><span>{quote.place}</span></div>
                </div>
                <span className="otc-project">{quote.project}<small>{quote.value}</small></span>
                <StatusPill status={quote.status} />
                <span className="otc-owner">{quote.owner}</span>
                <button type="button" className="otc-row-action" aria-label={`Abrir ${quote.client}`} onClick={() => onNavigate("cotizaciones")}><MoreHorizontal size={16} /></button>
              </div>
            ))}
          </div>
        </section>

        <aside className="otc-section">
          <div className="otc-section-heading">
            <h2>Actividad reciente</h2>
            <p>En vivo</p>
          </div>
          <div className="otc-activity-list">
            <div className="otc-activity alert">
              <b>SMS no enviado</b>
              <p>Número terminado en 2316 · revisar consentimiento</p>
              <time>hace 5 min</time>
            </div>
            <div className="otc-activity">
              <b>Nueva cotización recibida</b>
              <p>Carlos Méndez · Railing en Tampa</p>
              <time>hace 12 min</time>
            </div>
            <div className="otc-activity">
              <b>Pregunta en el chat</b>
              <p>“Can you give me a quote for a driveway gate?”</p>
              <time>hace 1 hora</time>
            </div>
          </div>

          <div className="otc-assignment">
            <h3>Reparto de hoy</h3>
            <p>La carga del equipo, sin hojas de cálculo.</p>
            <div className="otc-owner-line">
              <div><strong>María R.</strong><span>3 seguimientos · 2 urgentes</span></div>
              <button type="button" onClick={() => { setAssigned(true); onToast("La solicitud fue asignada a María R."); }}>Asignar</button>
            </div>
            <div className="otc-owner-line">
              <div><strong>Diego M.</strong><span>2 órdenes · 1 instalación</span></div>
              <button type="button" onClick={() => onNavigate("produccion")}>Ver carga</button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function QuotesView({ onToast }: { onToast: (message: string) => void }) {
  const [filter, setFilter] = useState<"Todas" | Quote["status"]>("Todas");
  const visibleQuotes = filter === "Todas" ? quotes : quotes.filter((quote) => quote.status === filter);
  return (
    <div className="otc-view otc-subpage">
      <div className="otc-subpage-intro">
        <div className="otc-section-heading">
          <h2>La cola comercial</h2>
          <div style={{ display: "flex", gap: 7 }}>
            {(["Todas", "Nueva", "En seguimiento"] as const).map((item) => (
              <button type="button" key={item} className={`otc-quiet-button ${filter === item ? "active-filter" : ""}`} onClick={() => setFilter(item)}>{item}</button>
            ))}
          </div>
        </div>
        <p style={{ color: "#766d61", fontSize: 12, margin: 0 }}>Ordenadas por urgencia, no por la hora en que entraron.</p>
      </div>
      <div className="otc-subpage-panel otc-table">
        <div className="otc-table-head"><span>Cliente</span><span>Proyecto</span><span>Estado</span><span>Acción</span></div>
        {visibleQuotes.map((quote) => (
          <div className="otc-table-row" key={quote.client}>
            <div className="otc-client"><span className="otc-avatar">{quote.initials}</span><div><b>{quote.client}</b><span>{quote.place}</span></div></div>
            <span className="otc-project">{quote.project}<small>{quote.value}</small></span>
            <StatusPill status={quote.status} />
            <button type="button" className="otc-primary-button" onClick={() => onToast(`Abriendo el expediente de ${quote.client}`)}>Abrir expediente</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function ProductionView({ onToast }: { onToast: (message: string) => void }) {
  const jobs = [
    ["Puerta doble · Parker", "Soldadura", "75%", "Vie 27 sep"],
    ["Barandal · Rodríguez", "Medición confirmada", "35%", "Mar 01 oct"],
    ["Gate · Wilson", "Material listo", "58%", "Jue 03 oct"],
  ];
  return (
    <div className="otc-view otc-subpage">
      <div className="otc-subpage-intro"><div className="otc-section-heading"><h2>Tablero de taller</h2><p>Última actualización · 10:18</p></div></div>
      <div className="otc-subpage-panel otc-table">
        <div className="otc-table-head"><span>Trabajo</span><span>Etapa actual</span><span>Avance</span><span>Entrega</span></div>
        {jobs.map(([name, stage, progress, date]) => (
          <div className="otc-table-row" key={name}>
            <div className="otc-client"><span className="otc-avatar"><PackageCheck size={14} /></span><div><b>{name}</b><span>Taller Clearwater</span></div></div>
            <span className="otc-project">{stage}</span>
            <div><span style={{ display: "block", fontFamily: '"DM Mono", monospace', fontSize: 10 }}>{progress}</span><span style={{ display: "block", height: 4, marginTop: 6, background: "#d8d0c3" }}><span style={{ display: "block", width: progress, height: "100%", background: "var(--otc-olive)" }} /></span></div>
            <span className="otc-owner">{date}</span>
          </div>
        ))}
      </div>
      <button type="button" className="otc-quiet-button" style={{ marginTop: 15 }} onClick={() => onToast("Vista de producción completa preparada")}>Abrir tablero completo <ChevronRight size={13} /></button>
    </div>
  );
}

function ClientsView({ onToast }: { onToast: (message: string) => void }) {
  return (
    <div className="otc-view otc-subpage">
      <div className="otc-subpage-intro">
        <div className="otc-section-heading"><h2>Directorio de clientes</h2><button type="button" onClick={() => onToast("Exportación preparada para descarga")}>Exportar lista <ChevronRight size={12} /></button></div>
        <div style={{ position: "relative", maxWidth: 390, marginTop: 16 }}><Search size={15} style={{ position: "absolute", left: 11, top: 10, color: "#958979" }} /><input aria-label="Buscar cliente" placeholder="Buscar por nombre, ciudad o proyecto" style={{ width: "100%", height: 36, border: "1px solid var(--otc-line)", background: "rgba(255,252,245,.58)", padding: "0 12px 0 32px", color: "var(--otc-ink)", fontSize: 11 }} /></div>
      </div>
      <div className="otc-subpage-panel otc-table">
        <div className="otc-table-head"><span>Cliente</span><span>Último proyecto</span><span>Estado</span><span>Contacto</span></div>
        {quotes.map((quote, index) => (
          <div className="otc-table-row" key={quote.client}>
            <div className="otc-client"><span className="otc-avatar">{quote.initials}</span><div><b>{quote.client}</b><span>{quote.place}</span></div></div>
            <span className="otc-project">{quote.project}</span><StatusPill status={index === 0 ? "Nueva" : "En seguimiento"} /><button type="button" className="otc-quiet-button" onClick={() => onToast(`Abriendo historial de ${quote.client}`)}>Ver historial</button>
          </div>
        ))}
      </div>
    </div>
  );
}

function SettingsView({ onToast }: { onToast: (message: string) => void }) {
  return (
    <div className="otc-view otc-subpage">
      <div className="otc-settings-grid">
        <details className="otc-setting" open>
          <summary>Equipo y permisos <ChevronRight /></summary>
          <p>Define quién puede ver clientes, precios y ajustes sensibles.</p>
          <div className="otc-setting-content"><label>Administrador principal<input value="María Rodríguez · acceso completo" readOnly /></label><button type="button" className="otc-quiet-button" onClick={() => onToast("Gestión de equipo disponible en el panel completo")}>Gestionar equipo</button></div>
        </details>
        <details className="otc-setting">
          <summary>Alertas y comunicaciones <ChevronRight /></summary>
          <p>Controla qué eventos necesitan una señal inmediata.</p>
          <div className="otc-setting-content"><label>Alertas críticas<input value="SMS fallidos · cotizaciones sin dueño" readOnly /></label><button type="button" className="otc-quiet-button" onClick={() => onToast("Preferencias guardadas")}>Guardar preferencias</button></div>
        </details>
        <details className="otc-setting">
          <summary>Conexiones del estudio <ChevronRight /></summary>
          <p>Servicios que alimentan las operaciones, fuera del flujo diario.</p>
          <div className="otc-setting-content"><label>Estado<input value="Sitio web · conectado" readOnly /></label><button type="button" className="otc-quiet-button" onClick={() => onToast("Conexión verificada")}>Verificar conexión</button></div>
        </details>
        <details className="otc-setting">
          <summary>Copias de seguridad <ChevronRight /></summary>
          <p>Protege la historia del estudio antes de tocar configuraciones.</p>
          <div className="otc-setting-content"><label>Última copia<input value="Hoy, 03:10 · completa" readOnly /></label><button type="button" className="otc-quiet-button" onClick={() => onToast("Copia de seguridad iniciada")}>Crear copia ahora</button></div>
        </details>
      </div>
    </div>
  );
}

export default function OperationsCenter() {
  const [view, setView] = useState<ViewId>("hoy");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState("");

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2600);
  };

  const navigate = (nextView: ViewId) => {
    setView(nextView);
    setNotificationsOpen(false);
  };

  return (
    <div className="otc-shell">
      <div className="otc-grain" aria-hidden="true" />
      <div className="otc-layout">
        <aside className="otc-rail">
          <div className="otc-brand">
            <div className="otc-brand-mark"><span aria-hidden="true" /><h2>Iron Transformation</h2></div>
            <p>Centro de operaciones<br />Clearwater · Florida</p>
          </div>
          <div className="otc-rail-label">Trabajo del estudio</div>
          <nav className="otc-nav" aria-label="Navegación principal">
            {navItems.map(({ id, label, icon: Icon, count }) => (
              <button type="button" key={id} className={`otc-nav-item ${view === id ? "active" : ""}`} onClick={() => navigate(id)} aria-current={view === id ? "page" : undefined}>
                <Icon /><span>{label}</span>{count ? <small>{count}</small> : null}
              </button>
            ))}
          </nav>
          <div className="otc-rail-label">Capa administrativa</div>
          <nav className="otc-nav">
            <button type="button" className={`otc-nav-item ${view === "ajustes" ? "active" : ""}`} onClick={() => navigate("ajustes")}><Settings2 /><span>Ajustes</span></button>
          </nav>
          <div className="otc-rail-bottom">
            <div className="otc-operator"><span className="otc-avatar">MR</span><div><strong>María Rodríguez</strong><span>Administradora · en línea</span></div><ShieldCheck size={15} color="#d8bf92" /></div>
          </div>
        </aside>

        <main className="otc-main">
          <header className="otc-topbar">
            <div className="otc-breadcrumb"><PanelLeft size={14} /> Operaciones <span>/</span> <strong>{view === "hoy" ? "Hoy" : view === "ajustes" ? "Ajustes" : navItems.find((item) => item.id === view)?.label}</strong></div>
            <div className="otc-top-actions">
              <button type="button" className="otc-quiet-button" onClick={() => notify("Modo seguro activado")}><LockKeyhole size={14} /><span>Modo seguro</span></button>
              <div className="otc-notification-wrap">
                <button type="button" className="otc-icon-button" aria-label="Abrir notificaciones" aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={16} /><span className="otc-notification-dot" /></button>
                {notificationsOpen && <div className="otc-notifications" role="dialog" aria-label="Notificaciones">
                  <header><strong>Señales recientes</strong><button type="button" onClick={() => { setNotificationsOpen(false); notify("Notificaciones marcadas como leídas"); }}>Marcar leídas</button></header>
                  <div className="otc-notification"><b>SMS no enviado</b><p>Número terminado en 2316 necesita revisión.</p></div>
                  <div className="otc-notification"><b>Nueva cotización</b><p>Carlos Méndez · Railing en Tampa.</p></div>
                  <div className="otc-notification"><b>Instalación próxima</b><p>Puerta Parker · viernes 27 de septiembre.</p></div>
                </div>}
              </div>
            </div>
          </header>

          <div className="otc-page">
            <PageHeading view={view} />
            {view === "hoy" && <OperationsHome onNavigate={navigate} onToast={notify} />}
            {view === "cotizaciones" && <QuotesView onToast={notify} />}
            {view === "produccion" && <ProductionView onToast={notify} />}
            {view === "clientes" && <ClientsView onToast={notify} />}
            {view === "ajustes" && <SettingsView onToast={notify} />}
          </div>
        </main>
      </div>
      {toast && <div className="otc-toast" role="status"><Check size={15} />{toast}</div>}
    </div>
  );
}