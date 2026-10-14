import { useMemo } from "react";
import { Link } from "wouter";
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

const DESKTOP_NAVBAR_MENUS: {
  value: string;
  label: string;
  groups: { section: SectionId; group: string }[];
}[] = [
  {
    value: "catalogs",
    label: "Catálogos",
    groups: [{ section: "Negocio", group: "Catálogos" }],
  },
  {
    value: "more",
    label: "Más áreas",
    groups: [
      { section: "Negocio", group: "Resumen y actividad" },
      { section: "Negocio", group: "Clientes y ventas" },
      { section: "Negocio", group: "Producción y entrega" },
      { section: "Negocio", group: "Portafolio y reputación" },
      { section: "Contenido", group: "Sitio público" },
      { section: "Contenido", group: "Visibilidad y campañas" },
    ],
  },
  {
    value: "settings",
    label: "Ajustes",
    groups: [{ section: "Sistema", group: "Administración" }, { section: "Sistema", group: "Ajustes" }],
  },
];

const DAILY_ROUTE_HREFS = new Set(["/admin", "/admin/quotes", "/admin/appointments", "/admin/orders", "/admin/customers"]);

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

function DesktopDropdown({
  menu,
  routes,
  location,
}: {
  menu: (typeof DESKTOP_NAVBAR_MENUS)[number];
  routes: AdminRouteConfig[];
  location: string;
}) {
  const menuRoutes = routes.filter((route) =>
    !DAILY_ROUTE_HREFS.has(route.href) && menu.groups.some(
      (group) => route.section === group.section && route.group === group.group,
    ),
  );
  if (menuRoutes.length === 0) return null;
  const isActive = menuRoutes.some((route) => isActiveAdminRoute(location, route.href));

  return (
    <NavigationMenuItem value={menu.value}>
      <NavigationMenuTrigger
        className={`h-9 rounded-none border-b-2 px-2.5 text-[10px] font-bold uppercase tracking-wide sm:px-3 ${
          isActive
            ? "border-primary text-foreground"
            : "border-transparent text-muted-foreground"
        }`}
        data-testid={`button-admin-menu-${menu.value}`}
      >
        {menu.label}
      </NavigationMenuTrigger>
      <NavigationMenuContent className="z-[70] !w-[min(92vw,36rem)] !min-w-[min(92vw,36rem)] max-h-[calc(100dvh-4.5rem)] overflow-y-auto">
        <div className="border border-border bg-popover p-3 text-popover-foreground shadow-lg sm:p-4">
          <header className="mb-3 flex items-center justify-between gap-3 border-b border-border px-2 pb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-foreground">
              {menu.label}
            </h2>
            <span className="font-mono text-[10px] text-muted-foreground">
              {menuRoutes.length.toString().padStart(2, "0")}
              <span className="sr-only"> destinos</span>
            </span>
          </header>
          <div className={menu.groups.length > 1 ? "grid grid-cols-1 gap-x-4 sm:grid-cols-2" : "grid grid-cols-1"}>
            {menu.groups.map(({ section, group }) => (
              <RouteGroup
                key={`${section}-${group}`}
                section={section}
                group={group}
                routes={menuRoutes}
                location={location}
                mode="desktop"
              />
            ))}
          </div>
        </div>
      </NavigationMenuContent>
    </NavigationMenuItem>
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
    <nav className="hidden min-w-0 flex-1 lg:block" aria-label="Navegación administrativa">
      <NavigationMenu className="relative z-10 flex h-14 w-full max-w-none items-center justify-center">
        <NavigationMenuList className="flex w-full flex-1 list-none items-center justify-center gap-0">
          {[
            { href: "/admin", label: "Hoy" },
            { href: "/admin/quotes", label: "Cotizaciones" },
            { href: "/admin/appointments", label: "Visitas" },
            { href: "/admin/orders", label: "Órdenes" },
            { href: "/admin/customers", label: "Clientes" },
          ].map((item) => {
            const route = routes.find((candidate) => candidate.href === item.href);
            if (!route) return null;
            const isActive = isActiveAdminRoute(location, item.href);
            return (
              <NavigationMenuItem key={item.href} value={item.href}>
                <NavigationMenuLink asChild>
                  <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    className={`flex h-9 items-center border-b-2 px-2 text-[10px] font-bold uppercase tracking-wide transition-colors xl:px-2.5 ${
                      isActive ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                    data-testid={`desktop-tab-${item.href.split("/").pop() || "today"}`}
                  >
                    {item.label}
                  </Link>
                </NavigationMenuLink>
              </NavigationMenuItem>
            );
          })}
          {DESKTOP_NAVBAR_MENUS.map((menu) => (
            <DesktopDropdown
              key={menu.value}
              menu={menu}
              routes={routes}
              location={location}
            />
          ))}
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
