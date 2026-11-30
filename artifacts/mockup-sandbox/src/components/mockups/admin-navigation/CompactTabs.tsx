import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ChevronDown } from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/collapsible";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/tabs";
import { tokens } from "@workspace/iron-transformation-design-system/tokens";
import {
  groupOrder,
  routes,
  sections,
  type PreviewRoute,
  type SectionId,
} from "../../../ds/iron-transformation-design-system/mockups/admin-navigation/routeData";

type CompactTabsProps = {
  currentPath?: string;
  isMasterAdmin?: boolean;
};

function toHslChannels(hex: string) {
  const normalized = hex.replace("#", "");
  const red = Number.parseInt(normalized.slice(0, 2), 16) / 255;
  const green = Number.parseInt(normalized.slice(2, 4), 16) / 255;
  const blue = Number.parseInt(normalized.slice(4, 6), 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  const lightness = (max + min) / 2;
  const saturation =
    delta === 0 ? 0 : delta / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;

  if (delta !== 0) {
    if (max === red) hue = ((green - blue) / delta) % 6;
    else if (max === green) hue = (blue - red) / delta + 2;
    else hue = (red - green) / delta + 4;
    hue = Math.round(hue * 60);
    if (hue < 0) hue += 360;
  }

  return `${hue} ${Math.round(saturation * 1000) / 10}% ${Math.round(lightness * 1000) / 10}%`;
}

function getIronThemeStyle() {
  const customProperties: Record<string, string> = {};

  Object.entries(tokens.color.light).forEach(([role, value]) => {
    const cssRole = role.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    customProperties[`--${cssRole}`] = toHslChannels(value);
  });
  customProperties["--app-font-sans"] = tokens.fontFamily.sans
    .map((font) => (font.includes(" ") ? `"${font}"` : font))
    .join(", ");
  customProperties["--app-font-serif"] = tokens.fontFamily.serif
    .map((font) => (font.includes(" ") ? `"${font}"` : font))
    .join(", ");
  customProperties["--app-font-mono"] = tokens.fontFamily.mono
    .map((font) => (font.includes(" ") ? `"${font}"` : font))
    .join(", ");
  customProperties["--radius"] = tokens.radius;
  return customProperties as CSSProperties;
}

const ironThemeStyle = getIronThemeStyle();

function isActiveAdminRoute(location: string, href: string) {
  return location === href || (href !== "/admin" && location.startsWith(`${href}/`));
}

function getGroupKey(section: SectionId, group: string) {
  return `${section}:${group}`;
}

function getActiveRoute(location: string, routeList: PreviewRoute[]) {
  return routeList.find((route) => isActiveAdminRoute(location, route.href));
}

export function CompactTabs({
  currentPath = "/admin/analytics",
  isMasterAdmin = true,
}: CompactTabsProps) {
  const visibleRoutes = useMemo(
    () => routes.filter((route) => isMasterAdmin || !route.masterOnly),
    [isMasterAdmin],
  );
  const activeRoute = useMemo(
    () => getActiveRoute(currentPath, visibleRoutes),
    [currentPath, visibleRoutes],
  );
  const [activeSection, setActiveSection] = useState<SectionId>(
    activeRoute?.section ?? "Negocio",
  );
  const [openGroup, setOpenGroup] = useState(
    activeRoute ? getGroupKey(activeRoute.section, activeRoute.group) : "",
  );

  useEffect(() => {
    if (!activeRoute) return;
    setActiveSection(activeRoute.section);
    setOpenGroup(getGroupKey(activeRoute.section, activeRoute.group));
  }, [activeRoute]);

  return (
    <Tabs
      value={activeSection}
      onValueChange={(value) => setActiveSection(value as SectionId)}
      className="min-h-screen bg-background font-sans text-foreground"
      style={ironThemeStyle}
    >
      <header className="border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex flex-col gap-3 px-4 py-3 sm:px-6 md:flex-row md:items-center md:justify-between">
          <a
            href="/admin"
            aria-label="Iron Transformation, inicio de administración"
            className="flex shrink-0 items-center gap-3 text-sidebar-foreground no-underline"
          >
            <span
              aria-hidden="true"
              className="h-5 w-5 rotate-45 border border-sidebar-primary"
            />
            <span>
              <strong className="block text-sm font-bold tracking-tight text-sidebar-primary">
                IRON TRANSFORMATION
              </strong>
              <span className="mt-1 block text-xs text-sidebar-foreground/60">
                Centro de operaciones
              </span>
            </span>
          </a>

          <nav aria-label="Secciones administrativas" className="min-w-0">
            <TabsList
              aria-label="Secciones de navegación administrativa"
              className="h-auto w-full justify-start gap-1 overflow-x-auto rounded-none bg-transparent p-0 text-sidebar-foreground sm:w-auto"
            >
              {sections.map((section) => {
                const sectionCount = visibleRoutes.filter(
                  (route) => route.section === section,
                ).length;

                return (
                  <TabsTrigger
                    key={section}
                    value={section}
                    className="h-10 shrink-0 gap-2 rounded-none border-b-2 border-transparent px-4 py-2 text-sm font-semibold text-sidebar-foreground/65 shadow-none transition-colors hover:text-sidebar-foreground focus-visible:ring-sidebar-ring data-[state=active]:border-sidebar-primary data-[state=active]:bg-transparent data-[state=active]:text-sidebar-primary data-[state=active]:shadow-none"
                  >
                    <span>{section}</span>
                    <span
                      aria-label={`${sectionCount} destinos`}
                      className="font-mono text-xs text-sidebar-foreground/45"
                    >
                      {sectionCount.toString().padStart(2, "0")}
                    </span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </nav>

          <div className="flex items-center gap-3 border-t border-sidebar-foreground/10 pt-3 md:border-0 md:pt-0">
            <span className="hidden text-right sm:block">
              <strong className="block text-xs font-semibold">Administración</strong>
              <span className="text-xs text-sidebar-foreground/55">
                {isMasterAdmin ? "Acceso maestro" : "Acceso estándar"}
              </span>
            </span>
            <span
              aria-hidden="true"
              className="grid h-9 w-9 shrink-0 place-items-center border border-sidebar-foreground/20 font-mono text-xs font-bold text-sidebar-primary"
            >
              IT
            </span>
          </div>
        </div>
      </header>

      {sections.map((section) => {
        const sectionRoutes = visibleRoutes.filter(
          (route) => route.section === section,
        );
        const sectionGroups = groupOrder[section]
          .map((group) => ({
            group,
            routes: sectionRoutes.filter((route) => route.group === group),
          }))
          .filter((entry) => entry.routes.length > 0);

        return (
          <TabsContent key={section} value={section} className="m-0 outline-none">
            <div className="grid min-h-screen grid-cols-1 md:grid-cols-4">
              <aside
                aria-label={`Panel de navegación: ${section}`}
                className="border-b border-sidebar-border bg-sidebar text-sidebar-foreground md:col-span-1 md:border-b-0 md:border-r"
              >
                <div className="border-b border-sidebar-foreground/10 px-5 py-4">
                  <p className="text-xs font-bold uppercase tracking-widest text-sidebar-foreground/45">
                    Área seleccionada
                  </p>
                  <p className="mt-1 text-sm font-semibold text-sidebar-primary">
                    {section}
                  </p>
                </div>
                <nav
                  aria-label={`Grupos de rutas de ${section}`}
                  className="space-y-1 px-3 py-3"
                >
                  {sectionGroups.map(({ group, routes: groupRoutes }) => {
                    const groupKey = getGroupKey(section, group);
                    const groupIsOpen = openGroup === groupKey;
                    const groupHasActiveRoute = groupRoutes.some((route) =>
                      isActiveAdminRoute(currentPath, route.href),
                    );

                    return (
                      <Collapsible
                        key={groupKey}
                        open={groupIsOpen}
                        onOpenChange={(nextOpen) =>
                          setOpenGroup(nextOpen ? groupKey : "")
                        }
                      >
                        <CollapsibleTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`${group}, ${groupRoutes.length} destinos`}
                            className={`h-9 w-full justify-between rounded-none px-2 text-left text-xs font-bold uppercase tracking-wide text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-sidebar-ring ${
                              groupHasActiveRoute ? "text-sidebar-primary" : ""
                            }`}
                            data-testid={`compact-tabs-group-${section.toLowerCase()}-${group.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                          >
                            <span className="min-w-0 flex-1 truncate">{group}</span>
                            <span
                              aria-hidden="true"
                              className="ml-2 font-mono text-xs font-normal text-sidebar-foreground/40"
                            >
                              {groupRoutes.length.toString().padStart(2, "0")}
                            </span>
                            <ChevronDown
                              aria-hidden="true"
                              className={`ml-2 h-4 w-4 shrink-0 transition-transform ${
                                groupIsOpen ? "rotate-180" : ""
                              }`}
                            />
                          </Button>
                        </CollapsibleTrigger>
                        <CollapsibleContent>
                          <div className="space-y-1 pb-2 pt-1">
                            {groupRoutes.map((route) => {
                              const Icon = route.icon;
                              const isActive = isActiveAdminRoute(
                                currentPath,
                                route.href,
                              );

                              return (
                                <a
                                  key={route.href}
                                  href={route.href}
                                  aria-current={isActive ? "page" : undefined}
                                  aria-label={
                                    route.masterOnly
                                      ? `${route.label}, solo administrador maestro`
                                      : undefined
                                  }
                                  className={`flex min-h-9 items-center gap-2 border-l-2 border-transparent px-3 text-sm text-sidebar-foreground/65 no-underline transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-inset ${
                                    isActive
                                      ? "border-l-sidebar-primary bg-sidebar-primary/15 text-sidebar-accent-foreground"
                                      : ""
                                  }`}
                                  data-testid={`compact-tabs-route-${route.href.split("/").filter(Boolean).pop() || "dashboard"}`}
                                >
                                  <Icon
                                    aria-hidden="true"
                                    className="h-4 w-4 shrink-0"
                                  />
                                  <span className="min-w-0 flex-1 truncate">
                                    {route.label}
                                  </span>
                                  {route.masterOnly && (
                                    <Badge
                                      variant="outline"
                                      className="h-auto shrink-0 rounded-none border-sidebar-primary/40 px-1 py-0 text-xs font-medium text-sidebar-primary"
                                    >
                                      Maestro
                                    </Badge>
                                  )}
                                </a>
                              );
                            })}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    );
                  })}
                </nav>
              </aside>

              <main className="min-w-0 px-5 py-7 sm:px-8 md:col-span-3 md:px-10 md:py-10">
                <div className="mb-8 border-b border-border pb-6">
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                    Administración <span className="px-1 text-primary">/</span>{" "}
                    {section}
                  </p>
                  <h1 className="mt-3 text-3xl font-bold tracking-tight">
                    {activeRoute?.section === section
                      ? activeRoute.label
                      : section === "Negocio"
                        ? "Resumen y actividad"
                        : section}
                  </h1>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    Navegación agrupada por área, con la ruta activa y los accesos
                    disponibles para este perfil.
                  </p>
                </div>

                <section
                  aria-label="Contexto de la ruta activa"
                  className="max-w-3xl border border-border bg-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        Ruta actual
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        {activeRoute && (
                          <activeRoute.icon
                            aria-hidden="true"
                            className="h-4 w-4 text-primary"
                          />
                        )}
                        <h2 className="text-lg font-semibold">
                          {activeRoute?.label ?? "Sin ruta seleccionada"}
                        </h2>
                      </div>
                    </div>
                    {activeRoute?.section === section && (
                      <Badge variant="outline" className="rounded-none">
                        Activa
                      </Badge>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        Dirección
                      </p>
                      <p className="mt-2 break-all font-mono text-sm">
                        {currentPath}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                        Grupo de navegación
                      </p>
                      <p className="mt-2 text-sm font-semibold">
                        {activeRoute?.group ?? "—"}
                      </p>
                    </div>
                  </div>
                </section>

                <p className="mt-5 text-xs text-muted-foreground">
                  {isMasterAdmin
                    ? "Los destinos restringidos se muestran con la etiqueta Maestro."
                    : "Los destinos exclusivos para el administrador maestro están ocultos."}
                </p>
              </main>
            </div>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}