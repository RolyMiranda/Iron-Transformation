import { useMemo } from "react";
import { Link } from "wouter";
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
  mode: "desktop" | "mobile";
  onNavigate?: () => void;
};

const DAILY_ROUTE_HREFS = new Set([
  "/admin",
  "/admin/quotes",
  "/admin/appointments",
  "/admin/orders",
  "/admin/customers",
  "/admin/laura-calls",
  "/admin/installations",
]);

function RouteLink({
  route,
  location,
  mode,
  onNavigate,
}: {
  route: AdminRouteConfig;
  location: string;
  mode: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  const Icon = route.icon;
  const isActive = isActiveAdminRoute(location, route.href);
  const link = (
    <Link
      href={route.href}
      onClick={onNavigate}
      className={
        mode === "mobile"
          ? `flex min-h-11 w-full items-center gap-3 px-3 text-sm font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
              isActive
                ? "bg-sidebar-accent text-sidebar-primary"
                : "text-sidebar-foreground hover:bg-sidebar-accent"
            }`
          : `flex min-h-9 min-w-0 w-full items-center gap-3 border-l-2 px-3 text-sm font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sidebar-ring ${
              isActive
                ? "border-sidebar-primary bg-sidebar-accent text-sidebar-primary"
                : "border-transparent text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground"
            }`
      }
      aria-current={isActive ? "page" : undefined}
      data-testid={`${mode}-nav-${route.href.split("/").pop() || "dashboard"}`}
      title={route.label}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{route.label}</span>
        {isActive && mode === "mobile" && (
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-wide">
          Activa
        </span>
      )}
    </Link>
  );

  return link;
}

function RouteGroup({
  section,
  group,
  routes,
  location,
  mode,
  onNavigate,
}: {
  section: SectionId;
  group: string;
  routes: AdminRouteConfig[];
  location: string;
  mode: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  const groupRoutes = routes.filter((route) => route.section === section && route.group === group);
  if (groupRoutes.length === 0) return null;

  return (
    <div className={mode === "mobile" ? "mb-5" : "mb-4"}>
      <h3
        className={
          mode === "mobile"
            ? "mb-1 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
          : "mb-1 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50"
        }
      >
        {group}
      </h3>
      <ul className={mode === "mobile" ? "space-y-1" : "space-y-0.5"}>
        {groupRoutes.map((route) => (
          <li key={route.href}>
            <RouteLink
              route={route}
              location={location}
              mode={mode}
              onNavigate={onNavigate}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}

function DesktopNavigation({
  location,
  routes,
}: {
  location: string;
  routes: AdminRouteConfig[];
}) {
  return (
    <nav className="hidden min-h-0 flex-1 overflow-y-auto px-3 py-5 lg:flex lg:flex-col" aria-label="Navegación administrativa">
      <div className="space-y-5">
        <section aria-labelledby="admin-daily-navigation">
          <h2 id="admin-daily-navigation" className="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/50">
            Trabajo diario
          </h2>
          <ul className="space-y-1">
            {routes.filter((route) => DAILY_ROUTE_HREFS.has(route.href)).map((route) => (
              <li key={route.href}>
                <RouteLink route={route} location={location} mode="desktop" />
              </li>
            ))}
          </ul>
        </section>
        {ADMIN_SECTIONS.map((section) => {
          const sectionRoutes = routes.filter(
            (route) => route.section === section && !DAILY_ROUTE_HREFS.has(route.href),
          );
          if (sectionRoutes.length === 0) return null;
          return (
            <section key={section} aria-labelledby={`admin-desktop-${section}`}>
              <h2 id={`admin-desktop-${section}`} className="mb-2 border-b border-sidebar-border px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-sidebar-primary">
                {section}
              </h2>
              <div className="space-y-4">
                {ADMIN_NAV_GROUPS[section].map((group) => (
                  <RouteGroup
                    key={group}
                    section={section}
                    group={group}
                    routes={sectionRoutes}
                    location={location}
                    mode="desktop"
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </nav>
  );
}

function MobileNavigation({
  location,
  routes,
  onNavigate,
}: {
  location: string;
  routes: AdminRouteConfig[];
  onNavigate?: () => void;
}) {
  return (
    <nav
      className="min-h-0 flex-1 overflow-y-auto px-3 py-4"
      aria-label="Navegación principal"
    >
      <div className="space-y-6">
        {ADMIN_SECTIONS.map((section) => {
          const sectionRoutes = routes.filter(
            (route) =>
              route.section === section &&
              !MOBILE_PRIMARY_ROUTE_HREFS.has(route.href),
          );
          if (sectionRoutes.length === 0) return null;

          return (
            <section key={section} aria-labelledby={`admin-mobile-${section}`}>
              <header className="mb-2 flex items-center justify-between border-b border-border px-3 pb-2">
                <h2
                  id={`admin-mobile-${section}`}
                  className="text-xs font-bold uppercase tracking-wider text-primary"
                >
                  {section}
                </h2>
                <span className="font-mono text-xs text-muted-foreground">
                  {sectionRoutes.length.toString().padStart(2, "0")}
                  <span className="sr-only"> destinos</span>
                </span>
              </header>
              <div className="px-1">
                {ADMIN_NAV_GROUPS[section].map((group) => (
                  <RouteGroup
                    key={group}
                    section={section}
                    group={group}
                    routes={sectionRoutes}
                    location={location}
                    mode="mobile"
                    onNavigate={onNavigate}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </nav>
  );
}

export default function AdminNavigation({
  location,
  routes,
  mode,
  onNavigate,
}: AdminNavigationProps) {
  const displayedRoutes = useMemo(
    () =>
      mode === "mobile"
        ? routes.filter((route) => !MOBILE_PRIMARY_ROUTE_HREFS.has(route.href))
        : routes,
    [mode, routes],
  );

  return mode === "desktop" ? (
    <DesktopNavigation location={location} routes={displayedRoutes} />
  ) : (
    <MobileNavigation
      location={location}
      routes={displayedRoutes}
      onNavigate={onNavigate}
    />
  );
}
