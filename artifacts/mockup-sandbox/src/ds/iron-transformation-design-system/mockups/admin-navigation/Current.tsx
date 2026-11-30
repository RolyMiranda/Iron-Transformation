import { routes, sections } from "./routeData";
import "./AdminNavigationPreview.css";

function getCurrentRouteLabel(href: string, label: string) {
  if (href === "/admin/negocio") return "Negocio";
  if (href === "/admin/contenido") return "Contenido";
  if (href === "/admin/sistema") return "Sistema";
  if (href === "/admin/products") return "Productos";
  if (href === "/admin/door-catalog") return "Catálogo de puertas";
  if (href === "/admin/stair-railing-catalog") return "Catálogo de barandas";
  return label;
}

export function Current() {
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
        {sections.map((section) => (
          <section className="admin-nav-preview__section" key={section}>
            <span className="admin-nav-preview__section-label">
              {section === "Negocio" ? "Trabajo del estudio" : section === "Contenido" ? "Contenido y crecimiento" : "Capa administrativa"}
            </span>
            <nav className="admin-nav-preview__link-list" aria-label={section}>
              {routes.filter((route) => route.section === section).map((route) => {
                const Icon = route.icon;
                const isActive = route.href === "/admin/analytics";
                return (
                  <a
                    key={route.href}
                    href="#"
                    onClick={(event) => event.preventDefault()}
                    className={`admin-nav-preview__link ${isActive ? "is-active" : ""}`}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{getCurrentRouteLabel(route.href, route.label)}</span>
                  </a>
                );
              })}
            </nav>
          </section>
        ))}
        <div className="admin-nav-preview__operator">
          <span className="admin-nav-preview__avatar" aria-hidden="true">IT</span>
          <span><strong>Administración</strong><small>Acceso seguro · en línea</small></span>
        </div>
      </aside>
      <main className="admin-nav-preview__content">
        <h1>Analítica</h1>
        <p>La navegación completa permanece abierta en la barra lateral.</p>
      </main>
    </div>
  );
}
