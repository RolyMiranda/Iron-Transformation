import { useEffect, useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/iron-transformation-design-system/components/ui/collapsible";
import { groupOrder, routes, sections, type PreviewRoute, type SectionId } from "./routeData";
import "./ExtractedCurrent.css";

const currentLocation = "/admin/analytics";
const currentUserIsMasterAdmin = true;

function getGroupKey(section: SectionId, group: string) {
  return `${section}:${group}`;
}

function isActiveAdminRoute(location: string, href: string) {
  return location === href || (href !== "/admin" && location.startsWith(`${href}/`));
}

function PreviewLink({
  route,
  active,
}: {
  route: PreviewRoute;
  active: boolean;
}) {
  const Icon = route.icon;
  return (
    <a
      href="#"
      onClick={(event) => event.preventDefault()}
      className={`admin-operations-preview__nav-item font-sans text-sm ${active ? "is-active" : ""}`}
      aria-current={active ? "page" : undefined}
      data-testid={`extracted-current-nav-${route.href.split("/").pop() || "dashboard"}`}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{route.label}</span>
    </a>
  );
}

export function ExtractedCurrent() {
  const visibleRoutes = useMemo(
    () => routes.filter((route) => currentUserIsMasterAdmin || !route.masterOnly),
    [],
  );
  const activeRoute = useMemo(
    () => visibleRoutes.find((route) => isActiveAdminRoute(currentLocation, route.href)),
    [visibleRoutes],
  );
  const [openSection, setOpenSection] = useState<SectionId | null>(activeRoute?.section ?? "Negocio");
  const [openGroup, setOpenGroup] = useState(
    activeRoute ? getGroupKey(activeRoute.section, activeRoute.group) : "",
  );

  useEffect(() => {
    if (!activeRoute) return;
    setOpenSection(activeRoute.section);
    setOpenGroup(getGroupKey(activeRoute.section, activeRoute.group));
  }, [activeRoute]);

  return (
    <div className="admin-operations-preview">
      <aside className="admin-operations-preview__rail" aria-label="Navegación de operaciones">
        <a
          href="#"
          className="admin-operations-preview__brand"
          onClick={(event) => event.preventDefault()}
        >
          <span className="admin-operations-preview__brand-mark" aria-hidden="true" />
          <span>
            <strong>IRON TRANSFORMATION</strong>
            <small>Centro de operaciones<br />Clearwater · Florida</small>
          </span>
        </a>
        <nav className="admin-operations-preview__navigation" aria-label="Navegación administrativa">
          {sections.map((section) => {
            const sectionRoutes = visibleRoutes.filter((route) => route.section === section);
            if (sectionRoutes.length === 0) return null;
            const sectionOpen = openSection === section;
            const sectionId = section.toLowerCase();

            return (
              <section className="admin-operations-preview__group" key={section}>
                <Collapsible
                  open={sectionOpen}
                  onOpenChange={(nextOpen) => setOpenSection(nextOpen ? section : null)}
                >
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="admin-operations-preview__disclosure-trigger admin-operations-preview__section-trigger text-xs font-sans font-bold uppercase tracking-wider"
                      data-testid={`extracted-current-section-${sectionId}`}
                    >
                      <span>{section}</span>
                      <span className="admin-operations-preview__count text-xs font-normal" aria-hidden="true">
                        {sectionRoutes.length}
                      </span>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="admin-operations-preview__groups">
                      {groupOrder[section].map((group) => {
                        const groupRoutes = sectionRoutes.filter((route) => route.group === group);
                        if (groupRoutes.length === 0) return null;
                        const groupKey = getGroupKey(section, group);
                        const groupOpen = openGroup === groupKey;
                        const groupId = `${sectionId}-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

                        return (
                          <div className="admin-operations-preview__subgroup" key={groupKey}>
                            <Collapsible
                              open={groupOpen}
                              onOpenChange={(nextOpen) => setOpenGroup(nextOpen ? groupKey : "")}
                            >
                              <CollapsibleTrigger asChild>
                                <button
                                  type="button"
                                  className="admin-operations-preview__disclosure-trigger admin-operations-preview__subgroup-trigger text-xs font-sans font-semibold uppercase tracking-wide"
                                  data-testid={`extracted-current-group-${groupId}`}
                                >
                                  <span className="min-w-0 flex-1 truncate">{group}</span>
                                  <span className="admin-operations-preview__count text-xs" aria-hidden="true">
                                    {groupRoutes.length}
                                  </span>
                                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </CollapsibleTrigger>
                              <CollapsibleContent>
                                <div className="admin-operations-preview__subgroup-content">
                                  {groupRoutes.map((route) => (
                                    <PreviewLink
                                      key={route.href}
                                      route={route}
                                      active={isActiveAdminRoute(currentLocation, route.href)}
                                    />
                                  ))}
                                </div>
                              </CollapsibleContent>
                            </Collapsible>
                          </div>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </section>
            );
          })}
        </nav>
        <div className="admin-operations-preview__operator">
          <span className="admin-operations-preview__avatar" aria-hidden="true">IT</span>
          <span><strong>Administración</strong><small>Acceso seguro · en línea</small></span>
        </div>
      </aside>
      <main className="admin-operations-preview__content">
        <h1>Analítica</h1>
        <p>Baseline extraído de la navegación administrativa real, con las rutas y visibilidad por rol conservadas.</p>
      </main>
    </div>
  );
}
