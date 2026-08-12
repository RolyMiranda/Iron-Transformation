import { useEffect, useMemo, useRef } from "react";
import { Navigation } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { PortfolioProject } from "@workspace/api-client-react";

type CompletedProjectsMapProps = {
  projects: PortfolioProject[];
  compact?: boolean;
  admin?: boolean;
};

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[character] || character
  ));
}

function publicLocationLabel(project: PortfolioProject) {
  return [project.mapNeighborhood, project.city, project.mapPostalCodePartial]
    .filter(Boolean)
    .join(", ") || project.city;
}

function googleMapsUrl(project: PortfolioProject) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(publicLocationLabel(project))}`;
}

export default function CompletedProjectsMap({
  projects,
  compact = false,
  admin = false,
}: CompletedProjectsMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const mappableProjects = useMemo(
    () => projects.filter((project) => project.mapLatitude != null && project.mapLongitude != null),
    [projects],
  );

  useEffect(() => {
    if (!mapRef.current) return;
    mapInstance.current?.remove();

    const map = L.map(mapRef.current, {
      attributionControl: true,
      scrollWheelZoom: false,
    }).setView([27.8, -81.7], compact ? 6 : 7);
    mapInstance.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(map);

    const bounds = L.latLngBounds([]);
    const markerIcon = L.divIcon({
      className: "iron-map-marker",
      html: "<span></span>",
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    mappableProjects.forEach((project) => {
      const position: L.LatLngExpression = [project.mapLatitude!, project.mapLongitude!];
      bounds.extend(position);
      const title = escapeHtml(project.mapTitle || project.title);
      const address = escapeHtml(publicLocationLabel(project));
      const type = escapeHtml(project.type);
      const description = escapeHtml(project.mapDescription || project.description || "");
      const projectPath = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/portfolio/${encodeURIComponent(project.slug || String(project.id))}`;
      const content = `
        <div class="iron-map-popup">
          <strong>${title}</strong>
          <span>${type} · ${address}</span>
          ${description ? `<span>${description}</span>` : ""}
          <div class="iron-map-popup-links">
            <a href="${projectPath}">Ver proyecto</a>
            <a href="${googleMapsUrl(project)}" target="_blank" rel="noreferrer">Abrir en Google Maps</a>
          </div>
        </div>
      `;
      L.marker(position, { icon: markerIcon })
        .addTo(map)
        .bindPopup(content);
    });

    if (mappableProjects.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: compact ? 10 : 13 });
    } else if (mappableProjects.length === 1) {
      map.setView([mappableProjects[0].mapLatitude!, mappableProjects[0].mapLongitude!], compact ? 10 : 12);
    }

    const resizeTimer = window.setTimeout(() => map.invalidateSize(), 100);
    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapInstance.current = null;
    };
  }, [compact, mappableProjects]);

  return (
    <div className="relative">
      <div
        ref={mapRef}
        className={compact ? "h-72 w-full bg-secondary" : "h-[520px] w-full bg-secondary"}
        aria-label="Mapa de OpenStreetMap con instalaciones de Iron Transformation"
      />
      {mappableProjects.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-background/60 px-6 text-center backdrop-blur-[1px]">
          <div className="max-w-md">
            <Navigation className="mx-auto mb-4 h-8 w-8 text-primary" />
            <p className="text-sm font-semibold uppercase tracking-widest text-foreground">
              {admin ? "Añade una dirección pública para colocar este pin" : "Todavía no hay trabajos ubicados en el mapa"}
            </p>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {admin
                ? "El servidor convertirá la ciudad, vecindario y ZIP parcial en una ubicación técnica aproximada. No necesitas introducir coordenadas."
                : "Los trabajos publicados aparecerán aquí cuando tengan un área pública válida."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}