import { Link } from "wouter";
import { LogOut } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import AdminNavigation from "@/components/layout/AdminNavigation";
import { OPEN_ASSISTANT_EVENT } from "@/lib/adminOperations";
import type { AdminRouteConfig } from "@/components/layout/adminNavigationConfig";

type AdminDesktopSidebarProps = {
  location: string;
  routes: AdminRouteConfig[];
  accountName: string;
  logoUrl: string;
  siteName: string;
  onLogout: () => void;
};

export default function AdminDesktopSidebar({
  location,
  routes,
  accountName,
  logoUrl,
  siteName,
  onLogout,
}: AdminDesktopSidebarProps) {
  const initials = accountName
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toLocaleUpperCase();

  return (
    <aside
      className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground min-[900px]:flex"
      aria-label="Navegación del panel"
    >
      <div className="flex min-h-20 items-center gap-3 border-b border-sidebar-border px-5 py-4">
        <Link
          href="/admin"
          className="flex min-w-0 items-center gap-3"
          aria-label="Ir al inicio del panel de administración"
          data-testid="link-admin-sidebar-brand"
        >
          <img
            src={logoUrl}
            alt={siteName}
            className="h-9 w-9 shrink-0 object-contain"
            data-testid="img-admin-sidebar-logo"
          />
          <span className="min-w-0">
              <span className="block truncate text-sm font-bold uppercase tracking-wider text-sidebar-foreground">Iron</span>
              <span className="block truncate text-xs uppercase tracking-wide text-sidebar-foreground/50">Transformation · Admin</span>
          </span>
        </Link>
      </div>
      <AdminNavigation location={location} routes={routes} mode="desktop" onOpenAssistant={onLogout === undefined ? undefined : () => window.dispatchEvent(new Event(OPEN_ASSISTANT_EVENT))} />
      <div className="shrink-0 border-t border-sidebar-border px-4 py-4">
        <div className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center border border-sidebar-border bg-sidebar-accent text-xs font-semibold text-sidebar-primary" aria-hidden="true">
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold" data-testid="text-admin-account-name">{accountName}</span>
            <span className="block truncate text-xs text-sidebar-foreground/50">Taller · Clearwater</span>
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onLogout}
            className="h-9 w-9 shrink-0 text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-primary"
            aria-label="Cerrar sesión"
            data-testid="button-admin-logout"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </aside>
  );
}
