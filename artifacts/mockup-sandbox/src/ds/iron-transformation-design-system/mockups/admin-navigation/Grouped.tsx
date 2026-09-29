import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@workspace/iron-transformation-design-system/components/ui/collapsible";
import { groupOrder, routes, sections, type SectionId } from "./routeData";
import "./AdminNavigationPreview.css";

const activePath = "/admin/analytics";

function isActiveRoute(href: string) {
  return activePath === href || (href !== "/admin" && activePath.startsWith(`${href}/`));
}

function groupForActiveRoute() {
  const route = routes.find((candidate) => isActiveRoute(candidate.href));
  return route ? `${route.section}:${route.group}` : "";
}

export function Grouped() {
  const [openSection, setOpenSection] = useState<SectionId | null>("Negocio");
  const [openGroup, setOpenGroup] = useState(groupForActiveRoute);

  useEffect(() => {
    const activeRoute = routes.find((route) => isActiveRoute(route.href));
    if (!activeRoute) return;
    setOpenSection(activeRoute.section);
    setOpenGroup(`${activeRoute.section}:${activeRoute.group}`);
  }, []);

  return (
    <div className="admin-nav-preview">
      <aside className="admin-nav-preview__rail" aria-label="Navegación de operaciones">
        <a href="#" className="admin-nav-preview__brand" onClick={(event) => event.preventDefault()}>
          <span className="admin-nav-preview__brand-mark" aria-hidden="true" />
          <span>
            <strong>IRON TRANSFORMATION</strong>
            <small>Centro de operaciones<br />Clearwater · Florida</small>
          </span>
        </a>
        <nav aria-label="Navegación administrativa">
          {sections.map((section) => {
            const sectionRoutes = routes.filter((route) => route.section === section);
            const expanded = openSection === section;
            const sectionId = section.toLowerCase();
            return (
              <div className="admin-nav-preview__section" key={section}>
                <Collapsible
                  open={expanded}
                  onOpenChange={(nextOpen) => setOpenSection(nextOpen ? section : null)}
                >
                  <CollapsibleTrigger asChild>
                    <button
                      type="button"
                      className="admin-nav-preview__toggle admin-nav-preview__section-toggle"
                      aria-label={`${section}, ${sectionRoutes.length} destinos`}
                    >
                      <span>{section}</span>
                      <span className="admin-nav-preview__count">{sectionRoutes.length}</span>
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="space-y-1 px-3">
                      {groupOrder[section].map((group) => {
                        const groupRoutes = sectionRoutes.filter((route) => route.group === group);
                        if (groupRoutes.length === 0) return null;
                        const groupKey = `${section}:${group}`;
                        const groupExpanded = openGroup === groupKey;
                        const groupId = `${sectionId}-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
                        return (
                          <Collapsible
                            key={groupKey}
                            open={groupExpanded}
                            onOpenChange={(nextOpen) => setOpenGroup(nextOpen ? groupKey : "")}
                          >
                            <CollapsibleTrigger asChild>
                              <button
                                type="button"
                                className="admin-nav-preview__toggle admin-nav-preview__group-toggle"
                                aria-label={`${group}, ${groupRoutes.length} opciones`}
                                data-testid={`preview-toggle-${groupId}`}
                              >
                                <span>{group}</span>
                                <span className="admin-nav-preview__count">{groupRoutes.length}</span>
                                <ChevronDown className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <nav className="admin-nav-preview__group-links" aria-label={`${section}: ${group}`}>
                                {groupRoutes.map((route) => {
                                  const Icon = route.icon;
                                  const active = isActiveRoute(route.href);
                                  return (
                                    <a
                                      key={route.href}
                                      href="#"
                                      onClick={(event) => event.preventDefault()}
                                      className={`admin-nav-preview__link ${active ? "is-active" : ""}`}
                                      aria-current={active ? "page" : undefined}
                                    >
                                      <Icon className="h-4 w-4" aria-hidden="true" />
                                      <span>{route.label}</span>
                                    </a>
                                  );
                                })}
                              </nav>
                            </CollapsibleContent>
                          </Collapsible>
                        );
                      })}
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </div>
            );
          })}
        </nav>
        <div className="admin-nav-preview__operator">
          <span className="admin-nav-preview__avatar" aria-hidden="true">IT</span>
          <span><strong>Administración</strong><small>Acceso seguro · en línea</small></span>
        </div>
      </aside>
      <main className="admin-nav-preview__content">
        <h1>Analítica</h1>
        <p>La sección activa se abre sola; las demás opciones quedan agrupadas y plegadas hasta necesitarlas.</p>
      </main>
    </div>
  );
}
