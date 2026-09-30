import { useMemo } from "react";
import { Link } from "wouter";
import { Menu } from "lucide-react";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/navigation-menu";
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
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-secondary"
            }`
          : `flex min-h-8 min-w-0 w-full items-center gap-2 px-2 text-xs font-sans transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-popover-foreground hover:bg-accent hover:text-accent-foreground"
            }`
      }
      aria-current={isActive ? "page" : undefined}
      data-testid={`${mode}-nav-${route.href.split("/").pop() || "dashboard"}`}
      title={route.label}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{route.label}</span>
      {isActive && (
        <span className="shrink-0 font-mono text-[10px] uppercase tracking-wide">
          Activa
        </span>
      )}
    </Link>
  );

  return mode === "desktop" ? (
    <NavigationMenuLink asChild>{link}</NavigationMenuLink>
  ) : (
    link
  );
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
            : "mb-1 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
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

function DesktopSection({
  section,
  routes,
  location,
}: {
  section: SectionId;
  routes: AdminRouteConfig[];
  location: string;
}) {
  const sectionRoutes = routes.filter((route) => route.section === section);
  if (sectionRoutes.length === 0) return null;
  const isBusiness = section === "Negocio";

  return (
    <section
      className={`min-w-0 px-4 py-4 first:pl-5 last:pr-5 ${isBusiness ? "sm:col-span-2 lg:col-span-2" : ""}`}
      aria-labelledby={`admin-desktop-${section}`}
    >
      <header className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3">
        <h2
          id={`admin-desktop-${section}`}
          className="text-xs font-bold uppercase tracking-wider text-foreground"
        >
          {section}
        </h2>
        <span className="font-mono text-xs text-muted-foreground">
          {sectionRoutes.length.toString().padStart(2, "0")}
          <span className="sr-only"> destinos</span>
        </span>
      </header>
      <div className={isBusiness ? "grid grid-cols-2 gap-x-5" : "space-y-0"}>
        {isBusiness ? (
          <>
            <div>
              {ADMIN_NAV_GROUPS[section].slice(0, 2).map((group) => (
                <RouteGroup
                  key={group}
                  section={section}
                  group={group}
                  routes={routes}
                  location={location}
                  mode="desktop"
                />
              ))}
            </div>
            <div>
              {ADMIN_NAV_GROUPS[section].slice(2).map((group) => (
                <RouteGroup
                  key={group}
                  section={section}
                  group={group}
                  routes={routes}
                  location={location}
                  mode="desktop"
                />
              ))}
            </div>
          </>
        ) : (
          ADMIN_NAV_GROUPS[section].map((group) => (
            <RouteGroup
              key={group}
              section={section}
              group={group}
              routes={routes}
              location={location}
              mode="desktop"
            />
          ))
        )}
      </div>
    </section>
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
    <nav className="hidden sm:block" aria-label="Navegación administrativa">
      <NavigationMenu className="absolute inset-x-0 top-0 z-30 flex h-14 w-full max-w-none items-center justify-start">
        <NavigationMenuList className="ml-44 flex w-full flex-1 list-none items-center justify-start space-x-0">
          <NavigationMenuItem value="admin-destinations">
            <NavigationMenuTrigger
              className="h-10 gap-2 px-4"
              data-testid="button-admin-destination-menu"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
              Menú
              <span className="font-mono text-xs text-muted-foreground">{routes.length}</span>
            </NavigationMenuTrigger>
            <NavigationMenuContent className="max-h-[calc(100dvh-3.5rem)] w-screen overflow-y-auto md:w-screen">
              <div className="w-full border-y border-border bg-popover text-popover-foreground shadow-lg">
                <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3">
                  <div>
                    <p className="text-sm font-semibold">Todos los destinos</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Secciones y grupos completos, siempre visibles.
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs uppercase tracking-wide text-muted-foreground">
                    Acceso administrativo
                  </span>
                </div>
                <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
                  {ADMIN_SECTIONS.map((section) => (
                    <DesktopSection
                      key={section}
                      section={section}
                      routes={routes}
                      location={location}
                    />
                  ))}
                </div>
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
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
