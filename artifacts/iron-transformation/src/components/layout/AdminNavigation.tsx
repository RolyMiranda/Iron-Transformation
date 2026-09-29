import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/collapsible";
import {
  ADMIN_NAV_GROUPS,
  ADMIN_SECTIONS,
  MOBILE_PRIMARY_ROUTE_HREFS,
  isActiveAdminRoute,
  type AdminRouteConfig,
  type SectionId,
} from "./adminNavigationConfig";

type AdminNavigationProps = {
  location: string;
  routes: AdminRouteConfig[];
  mode: "rail" | "mobile";
  onNavigate?: () => void;
};

function getGroupKey(section: SectionId, group: string) {
  return `${section}:${group}`;
}

export default function AdminNavigation({
  location,
  routes,
  mode,
  onNavigate,
}: AdminNavigationProps) {
  const isMobile = mode === "mobile";
  const displayedRoutes = useMemo(
    () => routes.filter((route) => !isMobile || !MOBILE_PRIMARY_ROUTE_HREFS.has(route.href)),
    [isMobile, routes],
  );
  const activeRoute = useMemo(
    () => routes.find((route) => isActiveAdminRoute(location, route.href)),
    [location, routes],
  );
  const [openSection, setOpenSection] = useState<SectionId | null>(activeRoute?.section ?? "Negocio");
  const [openGroup, setOpenGroup] = useState<string>(
    activeRoute ? getGroupKey(activeRoute.section, activeRoute.group) : "",
  );

  useEffect(() => {
    if (!activeRoute) return;
    setOpenSection(activeRoute.section);
    setOpenGroup(getGroupKey(activeRoute.section, activeRoute.group));
  }, [activeRoute]);

  return (
    <nav
      className={isMobile ? "min-h-0 flex-1 overflow-y-auto px-3 py-4" : "admin-operations-navigation"}
      aria-label={isMobile ? "Navegación principal" : "Navegación administrativa"}
    >
      {ADMIN_SECTIONS.map((section) => {
        const sectionRoutes = displayedRoutes.filter((route) => route.section === section);
        if (sectionRoutes.length === 0) return null;
        const sectionOpen = openSection === section;
        const sectionId = section.toLowerCase();

        return (
          <section
            className={isMobile ? "mb-3" : "admin-operations-group"}
            key={section}
          >
            <Collapsible
              open={sectionOpen}
              onOpenChange={(nextOpen) => setOpenSection(nextOpen ? section : null)}
            >
              <CollapsibleTrigger asChild>
                <button
                  type="button"
                  className={
                    isMobile
                      ? "flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left text-xs font-sans font-bold uppercase tracking-wider text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      : "admin-operations-disclosure-trigger admin-operations-section-trigger text-xs font-sans font-bold uppercase tracking-wider"
                  }
                  data-testid={`${mode}-nav-section-${sectionId}`}
                >
                  <span>{section}</span>
                  <span
                    className={`admin-operations-count ${isMobile ? "ml-auto text-muted-foreground" : ""} font-mono text-xs font-normal`}
                    aria-hidden="true"
                  >
                    {sectionRoutes.length}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${sectionOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className={isMobile ? "space-y-1" : "admin-operations-groups"}>
                  {ADMIN_NAV_GROUPS[section].map((group) => {
                    const groupRoutes = sectionRoutes.filter((route) => route.group === group);
                    if (groupRoutes.length === 0) return null;
                    const groupKey = getGroupKey(section, group);
                    const groupOpen = openGroup === groupKey;
                    const groupId = `${sectionId}-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

                    return (
                      <div className={isMobile ? "" : "admin-operations-subgroup"} key={groupKey}>
                        <Collapsible
                          open={groupOpen}
                          onOpenChange={(nextOpen) => setOpenGroup(nextOpen ? groupKey : "")}
                        >
                          <CollapsibleTrigger asChild>
                            <button
                              type="button"
                              className={
                                isMobile
                                  ? "flex min-h-11 w-full items-center gap-2 px-3 text-left text-xs font-sans font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                  : "admin-operations-disclosure-trigger admin-operations-subgroup-trigger text-xs font-sans font-semibold uppercase tracking-wide"
                              }
                              data-testid={`${mode}-nav-group-${groupId}`}
                            >
                              <span className="min-w-0 flex-1 truncate">{group}</span>
                                <span
                                  className={`admin-operations-count ${isMobile ? "text-muted-foreground" : ""} font-mono text-xs`}
                                  aria-hidden="true"
                                >
                                {groupRoutes.length}
                              </span>
                              <ChevronDown
                                className={`h-3.5 w-3.5 shrink-0 transition-transform ${groupOpen ? "rotate-180" : ""}`}
                                aria-hidden="true"
                              />
                            </button>
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className={isMobile ? "space-y-1 pb-2" : "admin-operations-subgroup-content"}>
                              {groupRoutes.map((route) => {
                                const Icon = route.icon;
                                const isActive = isActiveAdminRoute(location, route.href);
                                return (
                                  <Link
                                    key={route.href}
                                    href={route.href}
                                    onClick={onNavigate}
                                    className={
                                      isMobile
                                        ? `flex min-h-11 items-center gap-3 px-3 text-sm font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                                            isActive
                                              ? "bg-primary text-primary-foreground"
                                              : "text-foreground hover:bg-secondary"
                                          }`
                                        : `admin-operations-nav-item font-sans text-sm ${isActive ? "is-active" : ""}`
                                    }
                                    aria-current={isActive ? "page" : undefined}
                                    data-testid={`${mode}-nav-${route.href.split("/").pop() || "dashboard"}`}
                                  >
                                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    <span className="min-w-0 flex-1 truncate">{route.label}</span>
                                    {isActive && isMobile && (
                                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
                                    )}
                                  </Link>
                                );
                              })}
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
  );
}
