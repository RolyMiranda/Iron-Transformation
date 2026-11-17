import { useState } from "react";
import { Link } from "wouter";
import { ChevronDown, Sparkles } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@workspace/iron-transformation-design-system/components/ui/collapsible";
import {
  NAV_AREAS,
  PRIMARY_ROUTE_HREFS,
  isActiveAdminRoute,
  navAreaFor,
  type AdminRouteConfig,
  type NavArea,
} from "./adminNavigationConfig";

type AdminNavigationProps = {
  location: string;
  routes: AdminRouteConfig[];
  mode: "desktop" | "mobile";
  onNavigate?: () => void;
  onOpenAssistant?: () => void;
};

function RouteLink({ route, location, mode, onNavigate, primary }: {
  route: AdminRouteConfig;
  location: string;
  mode: "desktop" | "mobile";
  onNavigate?: () => void;
  primary?: boolean;
}) {
  const Icon = route.icon;
  const isActive = isActiveAdminRoute(location, route.href);
  const tone = mode === "mobile"
    ? isActive ? "bg-secondary text-foreground" : "text-foreground hover:bg-secondary"
    : isActive
      ? "border-sidebar-primary bg-sidebar-accent text-sidebar-primary"
      : "border-transparent text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground";
  return (
    <Link
      href={route.href}
      onClick={onNavigate}
      className={`ops-hover flex w-full min-w-0 items-center gap-3 border-l-2 px-3 font-sans focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${primary ? "min-h-11 text-sm font-semibold" : "min-h-9 text-sm"} ${tone}`}
      aria-current={isActive ? "page" : undefined}
      data-testid={`${mode}-nav-${route.href.split("/").pop() || "dashboard"}`}
      title={route.label}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{route.label}</span>
    </Link>
  );
}

function AreaGroup({ area, routes, location, mode, onNavigate }: {
  area: NavArea;
  routes: AdminRouteConfig[];
  location: string;
  mode: "desktop" | "mobile";
  onNavigate?: () => void;
}) {
  const containsActive = routes.some((route) => isActiveAdminRoute(location, route.href));
  const [open, setOpen] = useState(containsActive);
  if (!routes.length) return null;
  const muted = mode === "desktop" ? "text-sidebar-foreground/60 hover:text-sidebar-foreground" : "text-muted-foreground hover:text-foreground";
  return (
    <Collapsible open={open || containsActive} onOpenChange={setOpen}>
      <CollapsibleTrigger
        className={`ops-hover flex min-h-9 w-full items-center justify-between px-3 text-xs font-semibold uppercase tracking-wider ${muted}`}
        data-testid={`${mode}-nav-group-${area.replace(/\s+/g, "-").toLowerCase()}`}
      >
        {area}
        <ChevronDown className={`h-4 w-4 ${open || containsActive ? "rotate-180" : ""}`} aria-hidden="true" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="space-y-0.5 pb-2">
          {routes.map((route) => (
            <li key={route.href}><RouteLink route={route} location={location} mode={mode} onNavigate={onNavigate} /></li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function AdminNavigation({ location, routes, mode, onNavigate, onOpenAssistant }: AdminNavigationProps) {
  const primary = PRIMARY_ROUTE_HREFS
    .map((href) => routes.find((route) => route.href === href))
    .filter((route): route is AdminRouteConfig => Boolean(route));
  const secondary = routes.filter((route) => !PRIMARY_ROUTE_HREFS.includes(route.href));
  const assistantTone = mode === "desktop"
    ? "text-sidebar-primary hover:bg-sidebar-accent"
    : "text-foreground hover:bg-secondary";

  return (
    <nav
      className={mode === "desktop" ? "hidden min-h-0 flex-1 overflow-y-auto px-3 py-5 lg:flex lg:flex-col" : "min-h-0 flex-1 overflow-y-auto px-3 py-4"}
      aria-label="Navegación administrativa"
    >
      {primary.length > 0 && (
        <ul className="space-y-1" data-testid={`${mode}-nav-primary`}>
          {primary.map((route) => (
            <li key={route.href}><RouteLink route={route} location={location} mode={mode} onNavigate={onNavigate} primary /></li>
          ))}
        </ul>
      )}
      {onOpenAssistant && (
        <button
          type="button"
          onClick={() => { onNavigate?.(); onOpenAssistant(); }}
          className={`ops-hover mt-3 flex min-h-11 w-full items-center gap-3 border-l-2 border-transparent px-3 text-sm font-semibold ${assistantTone}`}
          data-testid={`${mode}-nav-assistant`}
        >
          <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
          Preguntar a Mía
        </button>
      )}
      <div className={`mt-5 space-y-1 border-t pt-4 ${mode === "desktop" ? "border-sidebar-border" : "border-border"}`}>
        {NAV_AREAS.map((area) => (
          <AreaGroup
            key={area}
            area={area}
            routes={secondary.filter((route) => navAreaFor(route) === area)}
            location={location}
            mode={mode}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </nav>
  );
}
