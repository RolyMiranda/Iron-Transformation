import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Command,
  LockKeyhole,
  Search,
  Star,
  X,
} from "lucide-react";
import "@workspace/iron-transformation-design-system/styles.css";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import {
  groupOrder,
  routes,
  sections,
  type SectionId,
} from "../../../ds/iron-transformation-design-system/mockups/admin-navigation/routeData";
import "./RouteFinder.css";

const initialPath = "/admin/analytics";

export function RouteFinder() {
  const [activePath, setActivePath] = useState(initialPath);
  const [activeSection, setActiveSection] = useState<SectionId>("Negocio");
  const [activeGroup, setActiveGroup] = useState("Resumen y actividad");
  const [query, setQuery] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedPaths, setSavedPaths] = useState<string[]>([
    "/admin/quotes",
    "/admin/analytics",
  ]);

  const activeRoute = routes.find((route) => route.href === activePath) ?? routes[0];
  const searching = query.trim().length > 0;
  const sectionRoutes = routes.filter((route) => route.section === activeSection);
  const groupNames = groupOrder[activeSection];
  const visibleRoutes = useMemo(() => {
    let candidates = routes;
    if (searching) {
      const normalizedQuery = query.trim().toLocaleLowerCase();
      candidates = candidates.filter((route) =>
        `${route.label} ${route.group} ${route.section} ${route.href}`
          .toLocaleLowerCase()
          .includes(normalizedQuery),
      );
    } else if (savedOnly) {
      candidates = candidates.filter((route) => savedPaths.includes(route.href));
    } else {
      candidates = candidates.filter(
        (route) => route.section === activeSection && route.group === activeGroup,
      );
    }

    if (savedOnly) {
      candidates = candidates.filter((route) => savedPaths.includes(route.href));
    }
    return candidates;
  }, [activeGroup, activeSection, query, savedOnly, savedPaths, searching]);

  const changeSection = (section: SectionId) => {
    setActiveSection(section);
    setActiveGroup(groupOrder[section][0]);
    setSavedOnly(false);
  };

  const chooseRoute = (href: string, section: SectionId, group: string) => {
    setActivePath(href);
    setActiveSection(section);
    setActiveGroup(group);
    setQuery("");
    setSavedOnly(false);
  };

  const toggleSaved = (href: string) => {
    setSavedPaths((current) =>
      current.includes(href)
        ? current.filter((savedPath) => savedPath !== href)
        : [...current, href],
    );
  };

  return (
    <main className="route-finder">
      <header className="rf-topbar">
        <div className="rf-brand">
          <span className="rf-brand-mark" aria-hidden="true" />
          <span className="rf-brand-name">IRON TRANSFORMATION</span>
          <span className="rf-brand-divider" aria-hidden="true" />
          <span className="rf-brand-context">Centro de operaciones</span>
        </div>
        <div className="rf-topbar-meta">
          <span className="rf-location">CLEARWATER · FLORIDA</span>
          <span className="rf-topbar-rule" aria-hidden="true" />
          <span className="rf-operator">
            <span className="rf-operator-avatar">IT</span>
            <span>Administración</span>
          </span>
        </div>
      </header>

      <div className="rf-shell">
        <div className="rf-breadcrumb" aria-label="Ruta de navegación">
          <span>Operaciones</span>
          <ChevronRight size={13} aria-hidden="true" />
          <span className="rf-breadcrumb-current">Explorar módulos</span>
        </div>

        <section className="rf-intro">
          <div className="rf-intro-copy">
            <p className="rf-eyebrow">DIRECTORIO DE HERRAMIENTAS</p>
            <h1>Todo el estudio.<br /><em>Una sola entrada.</em></h1>
            <p className="rf-intro-note">
              Busca por tarea, cliente o área y ve directo al espacio que necesitas.
            </p>
          </div>
          <div className="rf-current-card" aria-live="polite">
            <div className="rf-current-overline">
              <span className="rf-live-dot" />
              ESPACIO ACTUAL
            </div>
            <div className="rf-current-destination">
              <span className="rf-current-icon">
                <activeRoute.icon size={17} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <span>
                <strong>{activeRoute.label}</strong>
                <small>{activeRoute.section} / {activeRoute.group}</small>
              </span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </div>
            <span className="rf-current-path">{activeRoute.href}</span>
          </div>
        </section>

        <section className="rf-search-panel" aria-label="Buscar herramientas">
          <div className="rf-search-icon"><Search size={19} aria-hidden="true" /></div>
          <label className="rf-visually-hidden" htmlFor="route-finder-search">
            Buscar por nombre, área o ruta
          </label>
          <Input
            id="route-finder-search"
            className="rf-search-input"
            type="search"
            placeholder="¿Qué necesitas hacer? Busca por herramienta, área o ruta…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query ? (
            <Button
              variant="ghost"
              size="icon"
              className="rf-clear-search"
              aria-label="Limpiar búsqueda"
              onClick={() => setQuery("")}
            >
              <X size={16} aria-hidden="true" />
            </Button>
          ) : (
            <span className="rf-shortcut"><Command size={12} aria-hidden="true" /> K</span>
          )}
        </section>

        <div className="rf-section-heading">
          <div>
            <p className="rf-eyebrow">ELIGE UN ÁREA</p>
            <p className="rf-section-hint">Los destinos se organizan por el trabajo que resuelven.</p>
          </div>
          <span className="rf-total-count">
            <span>{routes.length.toString().padStart(2, "0")}</span> DESTINOS
          </span>
        </div>

        <nav className="rf-areas" aria-label="Áreas de administración">
          {sections.map((section) => {
            const count = routes.filter((route) => route.section === section).length;
            const selected = activeSection === section && !savedOnly;
            return (
              <Button
                key={section}
                variant={selected ? "secondary" : "ghost"}
                className={`rf-area-button ${selected ? "is-selected" : ""}`}
                aria-pressed={selected}
                onClick={() => changeSection(section)}
              >
                <span className={`rf-area-index rf-area-index-${section.toLowerCase()}`}>
                  {String(sections.indexOf(section) + 1).padStart(2, "0")}
                </span>
                <span className="rf-area-name">{section}</span>
                <span className="rf-area-count">{String(count).padStart(2, "0")}</span>
                <ChevronRight size={14} aria-hidden="true" />
              </Button>
            );
          })}
          <Button
            variant={savedOnly ? "secondary" : "ghost"}
            className={`rf-saved-filter ${savedOnly ? "is-selected" : ""}`}
            aria-pressed={savedOnly}
            onClick={() => setSavedOnly((value) => !value)}
          >
            <Star size={14} aria-hidden="true" />
            Guardados
            <span>{String(savedPaths.length).padStart(2, "0")}</span>
          </Button>
        </nav>

        <section className="rf-directory" aria-label="Directorio de destinos">
          <aside className="rf-group-index">
            <div className="rf-index-heading">
              <span>{searching ? "COINCIDENCIAS" : savedOnly ? "TUS ACCESOS" : "EN ESTA ÁREA"}</span>
              <span className="rf-index-line" />
            </div>
            {searching || savedOnly ? (
              <div className="rf-index-summary">
                {searching ? "Resultados en todas las áreas" : "Destinos guardados para volver rápido"}
              </div>
            ) : (
              <nav className="rf-group-list" aria-label={`Grupos de ${activeSection}`}>
                {groupNames.map((group, index) => {
                  const count = sectionRoutes.filter((route) => route.group === group).length;
                  const selected = activeGroup === group;
                  return (
                    <Button
                      key={group}
                      variant="ghost"
                      className={`rf-group-button ${selected ? "is-selected" : ""}`}
                      aria-pressed={selected}
                      onClick={() => setActiveGroup(group)}
                    >
                      <span className="rf-group-number">{String(index + 1).padStart(2, "0")}</span>
                      <span className="rf-group-label">{group}</span>
                      <span className="rf-group-count">{String(count).padStart(2, "0")}</span>
                    </Button>
                  );
                })}
              </nav>
            )}
            <div className="rf-index-foot">
              <span className="rf-index-foot-icon"><Check size={13} aria-hidden="true" /></span>
              <span>Atajos visibles<br />según tu acceso</span>
            </div>
          </aside>

          <div className="rf-results">
            <div className="rf-results-heading">
              <div>
                <p className="rf-results-kicker">
                  {searching ? "BÚSQUEDA GLOBAL" : savedOnly ? "ACCESO RÁPIDO" : activeSection.toUpperCase()}
                </p>
                <h2>{searching ? `Resultados para “${query.trim()}”` : savedOnly ? "Tus destinos guardados" : activeGroup}</h2>
              </div>
              <span className="rf-results-count">{String(visibleRoutes.length).padStart(2, "0")} módulos</span>
            </div>

            {visibleRoutes.length > 0 ? (
              <div className="rf-route-grid">
                {visibleRoutes.map((route, index) => {
                  const Icon = route.icon;
                  const current = activePath === route.href;
                  const isSaved = savedPaths.includes(route.href);
                  return (
                    <article
                      key={route.href}
                      className={`rf-route-card ${current ? "is-current" : ""}`}
                      style={{ "--route-order": index } as React.CSSProperties}
                    >
                      <Button
                        variant="ghost"
                        className="rf-route-open"
                        aria-current={current ? "page" : undefined}
                        aria-label={`Abrir ${route.label}`}
                        onClick={() => chooseRoute(route.href, route.section, route.group)}
                      >
                        <span className="rf-route-card-top">
                          <span className="rf-route-icon"><Icon size={18} strokeWidth={1.8} aria-hidden="true" /></span>
                          <span className="rf-route-meta">{route.section}</span>
                          {route.masterOnly && (
                            <span className="rf-master-mark" title="Solo acceso maestro">
                              <LockKeyhole size={12} aria-label="Solo acceso maestro" />
                            </span>
                          )}
                        </span>
                        <span className="rf-route-card-main">
                          <span className="rf-route-label">{route.label}</span>
                          <span className="rf-route-path">{route.href}</span>
                        </span>
                        <span className="rf-route-open-indicator">
                          {current ? <Check size={14} aria-hidden="true" /> : <ArrowUpRight size={14} aria-hidden="true" />}
                        </span>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={`rf-save-button ${isSaved ? "is-saved" : ""}`}
                        aria-label={isSaved ? `Quitar ${route.label} de guardados` : `Guardar ${route.label}`}
                        aria-pressed={isSaved}
                        onClick={() => toggleSaved(route.href)}
                      >
                        <Star size={14} fill={isSaved ? "currentColor" : "none"} aria-hidden="true" />
                      </Button>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="rf-empty-state">
                <span className="rf-empty-mark"><Search size={18} aria-hidden="true" /></span>
                <strong>{savedOnly ? "Aún no hay accesos guardados" : "No encontramos ese destino"}</strong>
                <span>
                  {savedOnly
                    ? "Marca la estrella de cualquier módulo para tenerlo a mano."
                    : "Prueba con otra palabra o busca por el nombre de un área."}
                </span>
                {(query || savedOnly) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setQuery("");
                      setSavedOnly(false);
                    }}
                  >
                    Ver destinos del área <ChevronRight size={13} aria-hidden="true" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </section>

        <footer className="rf-footer">
          <span className="rf-footer-status"><span className="rf-live-dot" /> SISTEMA DISPONIBLE</span>
          <span className="rf-footer-message">Selecciona un módulo para cambiar de espacio.</span>
          <span className="rf-footer-version">IRON / ADMIN · 01</span>
        </footer>
      </div>
    </main>
  );
}