import { useMemo, useState } from "react";
import {
  Archive,
  ArrowDownRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock3,
  Command,
  FileText,
  Filter,
  LayoutGrid,
  ListFilter,
  MessageSquareText,
  MoreHorizontal,
  PanelLeftClose,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UsersRound,
  Wrench,
  X,
} from "lucide-react";
import "./OperationsCommandBoard.css";

type Lane = "needs-attention" | "in-progress" | "ready";
type WorkItem = {
  id: number;
  initials: string;
  name: string;
  project: string;
  location: string;
  amount: string;
  lane: Lane;
  due: string;
  dueTone: "urgent" | "today" | "later";
  owner: string;
  kind: "Cotización" | "Producción";
  note: string;
};

const initialItems: WorkItem[] = [
  {
    id: 1,
    initials: "CM",
    name: "Carlos Méndez",
    project: "Railing · residencia",
    location: "Tampa, FL",
    amount: "$4,850",
    lane: "needs-attention",
    due: "Responder hoy",
    dueTone: "urgent",
    owner: "Sin asignar",
    kind: "Cotización",
    note: "Llegó desde el chat. Pidió un acabado negro mate y fotos de una instalación similar.",
  },
  {
    id: 2,
    initials: "LP",
    name: "Lucía Parker",
    project: "Puerta de entrada",
    location: "Clearwater, FL",
    amount: "$7,200",
    lane: "in-progress",
    due: "Hoy · 4:00 pm",
    dueTone: "today",
    owner: "María R.",
    kind: "Cotización",
    note: "La medida final está confirmada. Falta revisar la opción de vidrio antes de enviar.",
  },
  {
    id: 3,
    initials: "JW",
    name: "James Wilson",
    project: "Driveway gate",
    location: "Safety Harbor, FL",
    amount: "$5,600",
    lane: "ready",
    due: "Listo para enviar",
    dueTone: "later",
    owner: "Diego M.",
    kind: "Cotización",
    note: "La propuesta ya está calculada y solo espera una última revisión del margen.",
  },
  {
    id: 4,
    initials: "AR",
    name: "Ana Rodríguez",
    project: "Barandal interior",
    location: "Dunedin, FL",
    amount: "$3,180",
    lane: "in-progress",
    due: "Mañana · 10:00 am",
    dueTone: "later",
    owner: "María R.",
    kind: "Producción",
    note: "Corte terminado. El siguiente paso es confirmar la ventana de instalación con Ana.",
  },
  {
    id: 5,
    initials: "TS",
    name: "Tomás Silva",
    project: "Escalera · exterior",
    location: "Palm Harbor, FL",
    amount: "$9,430",
    lane: "needs-attention",
    due: "Medidas pendientes",
    dueTone: "urgent",
    owner: "Diego M.",
    kind: "Producción",
    note: "El equipo necesita una medida de obra antes de liberar el pedido de material.",
  },
];

const laneMeta: Record<Lane, { title: string; description: string; accent: string }> = {
  "needs-attention": {
    title: "Necesita decisión",
    description: "Bloqueos y respuestas que no pueden esperar",
    accent: "coral",
  },
  "in-progress": {
    title: "En movimiento",
    description: "Trabajo con una próxima acción definida",
    accent: "gold",
  },
  ready: {
    title: "Listo para avanzar",
    description: "Revisado y a un clic del siguiente paso",
    accent: "mint",
  },
};

function QueueCard({
  item,
  selected,
  onSelect,
}: {
  item: WorkItem;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button type="button" className={`ocb-card ${selected ? "is-selected" : ""}`} onClick={onSelect}>
      <div className="ocb-card-topline">
        <span className="ocb-avatar">{item.initials}</span>
        <span className={`ocb-kind ${item.kind === "Producción" ? "production" : ""}`}>{item.kind}</span>
        <MoreHorizontal size={16} className="ocb-more" />
      </div>
      <div className="ocb-card-copy">
        <strong>{item.name}</strong>
        <span>{item.project}</span>
      </div>
      <div className="ocb-card-meta">
        <span>{item.location}</span>
        <strong>{item.amount}</strong>
      </div>
      <div className="ocb-card-footer">
        <span className={`ocb-due ${item.dueTone}`}><Clock3 size={12} />{item.due}</span>
        <span className="ocb-owner">{item.owner}</span>
      </div>
    </button>
  );
}

function ActivityRail({ onToast }: { onToast: (message: string) => void }) {
  const [showAll, setShowAll] = useState(false);
  const activity = [
    { icon: CircleAlert, title: "SMS no enviado", detail: "Número terminado en 2316", time: "5 min", tone: "alert" },
    { icon: MessageSquareText, title: "Nueva conversación", detail: "Carlos preguntó por su railing", time: "12 min", tone: "chat" },
    { icon: Check, title: "Medidas confirmadas", detail: "Puerta Parker · Lucía", time: "31 min", tone: "done" },
  ];
  return (
    <aside className="ocb-activity">
      <div className="ocb-rail-heading">
        <div><span className="ocb-section-kicker">Señales</span><h2>Actividad en vivo</h2></div>
        <span className="ocb-live"><i /> En vivo</span>
      </div>
      <div className="ocb-activity-list">
        {(showAll ? [...activity, { icon: CalendarDays, title: "Instalación próxima", detail: "Viernes 27 · Clearwater", time: "1 h", tone: "calendar" }] : activity).map((event) => {
          const Icon = event.icon;
          return (
            <button type="button" className="ocb-activity-item" key={event.title} onClick={() => onToast(`${event.title}: ${event.detail}`)}>
              <span className={`ocb-activity-icon ${event.tone}`}><Icon size={15} /></span>
              <span className="ocb-activity-text"><strong>{event.title}</strong><small>{event.detail}</small></span>
              <time>{event.time}</time>
            </button>
          );
        })}
      </div>
      <button type="button" className="ocb-text-button" onClick={() => setShowAll((current) => !current)}>
        {showAll ? "Ver menos" : "Ver toda la actividad"} <ChevronRight size={14} />
      </button>

      <div className="ocb-team-card">
        <div className="ocb-team-icon"><UsersRound size={17} /></div>
        <div>
          <span className="ocb-section-kicker">Equipo hoy</span>
          <strong>5 personas · 11 tareas</strong>
          <div className="ocb-team-avatars"><span>MR</span><span>DM</span><span>AP</span><span>+2</span></div>
        </div>
        <button type="button" aria-label="Gestionar equipo" onClick={() => onToast("Abriendo reparto del equipo")}><ChevronRight size={15} /></button>
      </div>
    </aside>
  );
}

export default function OperationsCommandBoard() {
  const [items, setItems] = useState(initialItems);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [filter, setFilter] = useState<"Todos" | "Cotización" | "Producción">("Todos");
  const [query, setQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [compact, setCompact] = useState(false);

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesType = filter === "Todos" || item.kind === filter;
      const matchesSearch = !normalized || `${item.name} ${item.project} ${item.location}`.toLowerCase().includes(normalized);
      return matchesType && matchesSearch;
    });
  }, [filter, items, query]);

  const selectedItem = items.find((item) => item.id === selectedId) ?? null;
  const laneItems = (lane: Lane) => filteredItems.filter((item) => item.lane === lane);

  const updateSelected = (nextLane: Lane) => {
    if (!selectedItem) return;
    setItems((current) => current.map((item) => item.id === selectedItem.id ? { ...item, lane: nextLane } : item));
    notify(nextLane === "ready" ? "Trabajo marcado como listo para avanzar" : "Siguiente paso actualizado");
  };

  return (
    <div className="ocb-shell">
      <div className="ocb-noise" aria-hidden="true" />
      <header className="ocb-header">
        <div className="ocb-brand">
          <span className="ocb-brand-mark"><i /><i /><i /></span>
          <div><strong>Iron Transformation</strong><span>Centro de operaciones</span></div>
        </div>
        <div className="ocb-header-center">
          <span className="ocb-command-hint"><Command size={13} /> K</span>
          <label className="ocb-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar cliente, proyecto..." /><kbd>⌘ K</kbd></label>
        </div>
        <div className="ocb-header-actions">
          <span className="ocb-secure"><ShieldCheck size={14} /> Sistema seguro</span>
          <div className="ocb-notification-wrap">
            <button type="button" className={`ocb-header-icon ${notificationsOpen ? "active" : ""}`} aria-label="Abrir señales" onClick={() => setNotificationsOpen((current) => !current)}><Bell size={17} /><i /></button>
            {notificationsOpen && <div className="ocb-popover">
              <div className="ocb-popover-head"><strong>Señales recientes</strong><button type="button" onClick={() => { setNotificationsOpen(false); notify("Señales marcadas como revisadas"); }}><Check size={13} /> Revisar todo</button></div>
              <p><CircleAlert size={14} /> SMS sin consentimiento · hace 5 min</p>
              <p><MessageSquareText size={14} /> Carlos Méndez respondió · hace 12 min</p>
            </div>}
          </div>
          <span className="ocb-user"><span>MR</span><b>María R.</b><ChevronDown size={14} /></span>
        </div>
      </header>

      <main className="ocb-main">
        <div className="ocb-intro-row">
          <div>
            <span className="ocb-eyebrow"><span className="ocb-pulse" /> Martes · 24 de septiembre, 2024</span>
            <h1>Decide qué sigue.</h1>
            <p>Una cola compartida para que cada proyecto tenga contexto, responsable y movimiento.</p>
          </div>
          <button type="button" className="ocb-new-button" onClick={() => notify("Nuevo trabajo listo para capturar")}><Plus size={16} /> Nuevo trabajo</button>
        </div>

        <section className="ocb-summary">
          <div className="ocb-summary-lead"><span className="ocb-summary-number">{items.filter((item) => item.lane === "needs-attention").length}</span><span><strong>decisiones pendientes</strong><small>Lo que merece tu atención primero</small></span></div>
          <div className="ocb-summary-stat"><span>Pipeline activo</span><strong>$30,260</strong><small><ArrowUpRight size={12} /> 8.4% esta semana</small></div>
          <div className="ocb-summary-stat"><span>Tiempo de respuesta</span><strong>2h 18m</strong><small><ArrowDownRight size={12} /> 24 min menos</small></div>
          <div className="ocb-summary-stat"><span>En producción</span><strong>06 trabajos</strong><small className="neutral"><Wrench size={12} /> 3 para instalar</small></div>
        </section>

        <div className="ocb-toolbar">
          <div className="ocb-view-tabs">
            <button type="button" className="active"><LayoutGrid size={15} /> Cola de trabajo</button>
            <button type="button" onClick={() => { setCompact(true); notify("Vista compacta activada"); }}><ListFilter size={15} /> Lista</button>
          </div>
          <div className="ocb-filter-group">
            {(["Todos", "Cotización", "Producción"] as const).map((item) => <button type="button" key={item} className={filter === item ? "selected" : ""} onClick={() => setFilter(item)}>{item}</button>)}
            <button type="button" className="ocb-filter-button" onClick={() => notify("Filtros avanzados disponibles próximamente")}><Filter size={14} /> Filtrar</button>
            <button type="button" className={`ocb-collapse ${compact ? "active" : ""}`} aria-label="Cambiar densidad" onClick={() => setCompact((current) => !current)}><SlidersHorizontal size={15} /></button>
          </div>
        </div>

        <div className={`ocb-workspace ${compact ? "compact" : ""}`}>
          <div className="ocb-board">
            {(Object.keys(laneMeta) as Lane[]).map((lane) => {
              const meta = laneMeta[lane];
              const laneWork = laneItems(lane);
              return (
                <section className={`ocb-lane ${meta.accent}`} key={lane}>
                  <div className="ocb-lane-heading">
                    <div><h2>{meta.title}<span>{laneWork.length}</span></h2><p>{meta.description}</p></div>
                    <button type="button" aria-label={`Añadir a ${meta.title}`} onClick={() => notify(`Nuevo trabajo añadido a ${meta.title.toLowerCase()}`)}><Plus size={15} /></button>
                  </div>
                  <div className="ocb-lane-cards">
                    {laneWork.map((item) => <QueueCard item={item} selected={item.id === selectedId} onSelect={() => setSelectedId(item.id)} key={item.id} />)}
                    {laneWork.length === 0 && <div className="ocb-empty"><Sparkles size={18} /><span>Nada pendiente aquí</span></div>}
                  </div>
                </section>
              );
            })}
          </div>
          <ActivityRail onToast={notify} />
        </div>
      </main>

      {selectedItem && <aside className="ocb-detail-panel">
        <button type="button" className="ocb-detail-close" aria-label="Cerrar detalle" onClick={() => setSelectedId(null)}><X size={17} /></button>
        <div className="ocb-detail-header"><span className="ocb-avatar large">{selectedItem.initials}</span><div><span className="ocb-section-kicker">{selectedItem.kind}</span><h2>{selectedItem.name}</h2><p>{selectedItem.location}</p></div></div>
        <div className="ocb-detail-value"><span>Valor estimado</span><strong>{selectedItem.amount}</strong><span className={`ocb-due ${selectedItem.dueTone}`}><Clock3 size={12} /> {selectedItem.due}</span></div>
        <div className="ocb-detail-section"><span className="ocb-section-kicker">Próxima acción</span><p>{selectedItem.note}</p></div>
        <div className="ocb-detail-section"><span className="ocb-section-kicker">Responsable</span><button type="button" className="ocb-assignee" onClick={() => notify("Selector de responsable abierto")}><span className="ocb-avatar small">{selectedItem.owner === "Sin asignar" ? "?" : selectedItem.owner.slice(0, 2).toUpperCase()}</span>{selectedItem.owner}<ChevronDown size={14} /></button></div>
        <div className="ocb-detail-actions">
          <button type="button" className="ocb-primary-action" onClick={() => updateSelected("ready")}><Check size={15} /> Marcar listo</button>
          <button type="button" className="ocb-secondary-action" onClick={() => notify("Nota añadida al historial")}><FileText size={15} /> Añadir nota</button>
          <button type="button" className="ocb-secondary-action" onClick={() => notify("Conversación abierta")}><MessageSquareText size={15} /> Contactar</button>
        </div>
        <button type="button" className="ocb-archive" onClick={() => { setItems((current) => current.filter((item) => item.id !== selectedItem.id)); setSelectedId(null); notify("Trabajo archivado"); }}><Archive size={14} /> Archivar trabajo</button>
      </aside>}

      {toast && <div className="ocb-toast" role="status"><Check size={15} /> {toast}</div>}
      <button type="button" className="ocb-mobile-hint" aria-label="Ocultar detalle" onClick={() => setSelectedId(null)}><PanelLeftClose size={14} /></button>
    </div>
  );
}