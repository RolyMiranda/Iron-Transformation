import { useEffect, useState } from "react";
import { Menu, MoreHorizontal } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/navigation-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/sheet";
import { groupOrder, routes, sections, type PreviewRoute, type SectionId } from "./routeData";

const currentLocation = "/admin/analytics";
const currentUserIsMasterAdmin = true;
const mobilePrimaryHrefs = new Set([
  "/admin",
  "/admin/quotes",
  "/admin/laura",
  "/admin/orders",
]);

const visibleRoutes = routes.filter(
  (route) => currentUserIsMasterAdmin || !route.masterOnly,
);

function isActiveRoute(href: string) {
  return currentLocation === href || (href !== "/admin" && currentLocation.startsWith(`${href}/`));
}

function getMobileLabel(route: PreviewRoute) {
  return route.href === "/admin" ? "Inicio" : route.label;
}

function getSectionRoutes(section: SectionId, excludeMobilePrimary = false) {
  return visibleRoutes.filter(
    (route) =>
      route.section === section &&
      (!excludeMobilePrimary || !mobilePrimaryHrefs.has(route.href)),
  );
}

function getGroupRoutes(section: SectionId, group: string, excludeMobilePrimary = false) {
  return getSectionRoutes(section, excludeMobilePrimary).filter((route) => route.group === group);
}

function RouteAnchor({
  route,
  mobile = false,
}: {
  route: PreviewRoute;
  mobile?: boolean;
}) {
  const Icon = route.icon;
  const active = isActiveRoute(route.href);

  const link = (
    <a
      href={route.href}
      onClick={(event) => event.preventDefault()}
      className={
        mobile
          ? `flex min-h-11 items-center gap-3 px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-secondary"
            }`
          : `flex min-h-8 min-w-0 items-center gap-2 px-2 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              active
                ? "bg-primary text-primary-foreground"
                : "text-popover-foreground hover:bg-accent hover:text-accent-foreground"
            }`
      }
      aria-current={active ? "page" : undefined}
      data-testid={`all-visible-route-${route.href.split("/").pop() || "dashboard"}`}
      title={route.label}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{route.label}</span>
      {active && (
        <span className="shrink-0 font-mono text-xs uppercase tracking-wide">
          Activa
        </span>
      )}
    </a>
  );

  return mobile ? link : <NavigationMenuLink asChild>{link}</NavigationMenuLink>;
}

function GroupList({
  section,
  group,
  mobile = false,
  excludeMobilePrimary = false,
}: {
  section: SectionId;
  group: string;
  mobile?: boolean;
  excludeMobilePrimary?: boolean;
}) {
  const groupRoutes = getGroupRoutes(section, group, excludeMobilePrimary);
  if (groupRoutes.length === 0) return null;

  return (
    <div className={mobile ? "mb-5" : "mb-4"}>
      <h3
        className={
          mobile
            ? "mb-1 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
            : "mb-1 px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
        }
      >
        {group}
      </h3>
      <div className={mobile ? "space-y-1" : "space-y-0.5"}>
        {groupRoutes.map((route) => (
          <RouteAnchor key={route.href} route={route} mobile={mobile} />
        ))}
      </div>
    </div>
  );
}

function DesktopSection({ section }: { section: SectionId }) {
  const sectionRoutes = getSectionRoutes(section);
  const isBusiness = section === "Negocio";

  return (
    <section
      className={`min-w-0 px-4 py-4 first:pl-5 last:pr-5 ${
        isBusiness ? "col-span-2" : ""
      }`}
      aria-labelledby={`all-visible-desktop-${section}`}
    >
      <header className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3">
        <h2
          id={`all-visible-desktop-${section}`}
          className="text-xs font-bold uppercase tracking-wider text-foreground"
        >
          {section}
        </h2>
        <span className="font-mono text-xs text-muted-foreground" aria-label={`${sectionRoutes.length} destinos`}>
          {sectionRoutes.length.toString().padStart(2, "0")}
        </span>
      </header>
      {isBusiness ? (
        <div className="grid grid-cols-2 gap-x-5">
          <div>
            {groupOrder[section].slice(0, 2).map((group) => (
              <GroupList key={group} section={section} group={group} />
            ))}
          </div>
          <div>
            {groupOrder[section].slice(2).map((group) => (
              <GroupList key={group} section={section} group={group} />
            ))}
          </div>
        </div>
      ) : (
        groupOrder[section].map((group) => (
          <GroupList key={group} section={section} group={group} />
        ))
      )}
    </section>
  );
}

function DesktopMenu() {
  return (
    <div className="hidden md:block">
      <NavigationMenu
        defaultValue="admin-destinations"
        className="absolute inset-x-0 top-0 z-30 flex h-16 w-full max-w-none items-center justify-start"
      >
        <NavigationMenuList className="ml-56 flex w-full flex-1 list-none items-center justify-start space-x-0">
          <NavigationMenuItem value="admin-destinations">
            <NavigationMenuTrigger className="h-10 gap-2 px-4">
              <Menu className="h-4 w-4" aria-hidden="true" />
              Menú
              <span className="font-mono text-xs text-muted-foreground">
                {visibleRoutes.length}
              </span>
            </NavigationMenuTrigger>
            <NavigationMenuContent className="md:w-screen">
              <div className="w-full border-y border-border bg-popover text-popover-foreground shadow-lg">
                <div className="flex items-center justify-between gap-4 border-b border-border px-5 py-3">
                  <div>
                    <p className="text-sm font-semibold">Todos los destinos</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Secciones y grupos completos, siempre visibles.
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-xs uppercase tracking-wide text-muted-foreground">
                    {currentUserIsMasterAdmin ? "Vista master" : "Acceso administrativo"}
                  </span>
                </div>
                <div className="grid grid-cols-4 divide-x divide-border">
                  {sections.map((section) => (
                    <DesktopSection key={section} section={section} />
                  ))}
                </div>
              </div>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </div>
  );
}

function MobileSection({ section }: { section: SectionId }) {
  const sectionRoutes = getSectionRoutes(section, true);
  if (sectionRoutes.length === 0) return null;

  return (
    <section className="mb-5" aria-labelledby={`all-visible-mobile-${section}`}>
      <header className="mb-2 flex items-center justify-between border-b border-border px-3 pb-2">
        <h2
          id={`all-visible-mobile-${section}`}
          className="text-xs font-bold uppercase tracking-wider text-primary"
        >
          {section}
        </h2>
        <span className="font-mono text-xs text-muted-foreground">
          {sectionRoutes.length.toString().padStart(2, "0")}
        </span>
      </header>
      <div className="px-1">
        {groupOrder[section].map((group) => (
          <GroupList
            key={group}
            section={section}
            group={group}
            mobile
            excludeMobilePrimary
          />
        ))}
      </div>
    </section>
  );
}

function MobileNavigation() {
  const [open, setOpen] = useState(() => window.matchMedia("(max-width: 767px)").matches);
  const mobileRoutes = visibleRoutes.filter((route) => mobilePrimaryHrefs.has(route.href));

  useEffect(() => {
    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const syncOpenState = () => setOpen(mediaQuery.matches);
    mediaQuery.addEventListener("change", syncOpenState);
    return () => mediaQuery.removeEventListener("change", syncOpenState);
  }, []);

  const mobileBottomBar = (
    <nav
      className={`border-t border-border bg-card pb-0 ${
        open ? "shrink-0" : "fixed inset-x-0 bottom-0 z-40 md:hidden"
      }`}
      aria-label="Navegación principal móvil"
      data-testid="all-visible-mobile-bottom-navigation"
    >
      <div className="mx-auto grid h-16 max-w-lg grid-cols-5">
        {mobileRoutes.map((route) => {
          const Icon = route.icon;
          const active = isActiveRoute(route.href);
          return (
            <Button
              asChild
              key={route.href}
              variant="ghost"
              className="flex h-full min-w-0 flex-col gap-1 px-1 py-1"
            >
              <a
                href={route.href}
                onClick={(event) => event.preventDefault()}
                aria-current={active ? "page" : undefined}
                aria-label={getMobileLabel(route)}
                title={route.label}
              >
                <Icon
                  className={`h-4 w-4 ${active ? "text-primary" : "text-muted-foreground"}`}
                  aria-hidden="true"
                />
                <span
                  className={`max-w-full truncate text-xs font-bold uppercase tracking-wide ${
                    active ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {getMobileLabel(route)}
                </span>
              </a>
            </Button>
          );
        })}
        <SheetTrigger asChild>
          <Button
            variant="ghost"
            className="flex h-full min-w-0 flex-col gap-1 px-1 py-1"
            aria-label="Abrir más secciones"
            aria-expanded={open}
          >
            <MoreHorizontal
              className={`h-5 w-5 ${open ? "text-primary" : "text-muted-foreground"}`}
              aria-hidden="true"
            />
            <span className={`text-xs font-bold uppercase tracking-wide ${open ? "text-primary" : "text-muted-foreground"}`}>
              Más
            </span>
          </Button>
        </SheetTrigger>
      </div>
    </nav>
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent
        side="bottom"
        className="flex h-dvh flex-col gap-0 overflow-hidden p-0 pt-8 md:hidden"
        aria-describedby="all-visible-mobile-description"
      >
        <SheetHeader className="shrink-0 border-b border-border px-4 pb-4 pr-12 text-left">
          <SheetTitle className="text-left">Menú</SheetTitle>
          <SheetDescription id="all-visible-mobile-description" className="text-left">
            Explora todas las secciones y grupos disponibles.
          </SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          {sections.map((section) => (
            <MobileSection key={section} section={section} />
          ))}
          <p className="px-3 pb-2 font-mono text-xs uppercase tracking-wide text-muted-foreground">
            {currentUserIsMasterAdmin ? "Vista master" : "Acceso administrativo"}
          </p>
        </div>
        {open && mobileBottomBar}
      </SheetContent>
      {!open && mobileBottomBar}
    </Sheet>
  );
}

export function AllVisibleDropdown() {
  return (
    <div className="min-h-[100dvh] bg-background font-sans text-foreground">
      <header className="relative z-30 flex h-16 items-center justify-between border-b border-border bg-background px-4 md:px-6">
        <div className="relative z-40 flex min-w-0 items-center gap-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center border border-primary text-primary" aria-hidden="true">
            <span className="h-3 w-3 rotate-45 border border-current" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold tracking-wide">IRON TRANSFORMATION</p>
            <p className="hidden text-xs text-muted-foreground sm:block">
              Centro de operaciones
            </p>
          </div>
        </div>
        <DesktopMenu />
        <div className="relative z-40 ml-auto hidden items-center gap-3 md:flex">
          <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            Clearwater · Florida
          </span>
          <span className="grid h-8 w-8 place-items-center bg-primary font-mono text-xs font-bold text-primary-foreground">
            IT
          </span>
        </div>
        <div className="relative z-40 ml-auto flex items-center gap-2 md:hidden">
          <span className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            MASTER
          </span>
          <span className="grid h-8 w-8 place-items-center bg-primary font-mono text-xs font-bold text-primary-foreground">
            IT
          </span>
        </div>
      </header>

      <main className="px-5 py-6 md:px-10 md:py-8">
        <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
          <span>Negocio</span>
          <span aria-hidden="true">/</span>
          <span>Resumen y actividad</span>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-primary">Analítica</span>
        </div>
        <section className="border border-border bg-card p-5 md:p-8">
          <p className="mb-2 font-mono text-xs uppercase tracking-wider text-muted-foreground">
            Espacio de trabajo
          </p>
          <h1 className="text-2xl font-bold tracking-tight">Analítica</h1>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">
            Destino actual. Usa Menú para encontrar rápidamente cualquier área administrativa.
          </p>
        </section>
      </main>

      <MobileNavigation />
    </div>
  );
}