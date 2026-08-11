import { useEffect, useMemo, useRef, useState } from "react";
import { Navigation } from "lucide-react";
import type { PortfolioProject } from "@workspace/api-client-react";

declare global {
  interface Window {
    google?: any;
  }
}

type CompletedProjectsMapProps = {
  projects: PortfolioProject[];
  googleMapsApiKey?: string | null;
  compact?: boolean;
  admin?: boolean;
};

export default function CompletedProjectsMap({
  projects,
  googleMapsApiKey,
  compact = false,
  admin = false,
}: CompletedProjectsMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const [googleReady, setGoogleReady] = useState(false);
  const mappableProjects = useMemo(
    () => projects.filter((project) => project.mapLatitude != null && project.mapLongitude != null),
    [projects],
  );

  useEffect(() => {
    if (!googleMapsApiKey || window.google?.maps || document.querySelector("script[data-google-maps]")) {
      if (window.google?.maps) setGoogleReady(true);
      return;
    }
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsApiKey)}`;
    script.async = true;
    script.defer = true;
    script.dataset.googleMaps = "true";
    script.onload = () => setGoogleReady(true);
    script.onerror = () => setGoogleReady(false);
    document.head.appendChild(script);
  }, [googleMapsApiKey]);

  useEffect(() => {
    if (!googleReady || !mapRef.current || !window.google?.maps) return;
    const map = new window.google.maps.Map(mapRef.current, {
      center: { lat: 27.8, lng: -81.7 },
      zoom: compact ? 6 : 7,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      styles: [
        { elementType: "geometry", stylers: [{ color: "#242424" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#b8b8b8" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#242424" }] },
        { featureType: "water", elementType: "geometry", stylers: [{ color: "#161616" }] },
      ],
    });
    const bounds = new window.google.maps.LatLngBounds();
    mappableProjects.forEach((project) => {
      const position = { lat: project.mapLatitude!, lng: project.mapLongitude! };
      bounds.extend(position);
      const marker = new window.google.maps.Marker({ map, position, title: project.mapTitle || project.title });
      const mapsUrl = project.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${project.mapLatitude},${project.mapLongitude}`;
      const projectPath = `${import.meta.env.BASE_URL.replace(/\/$/, "")}/portfolio/${encodeURIComponent(project.slug || String(project.id))}`;
      const title = (project.mapTitle || project.title).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
      const address = (project.mapAddress || project.city).replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
      const type = project.type.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
      const description = (project.mapDescription || project.description || "").replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
      const content = `<div style="max-width:260px;color:#171717"><strong>${title}</strong><br/><span>${type} · ${address}</span>${description ? `<br/><span>${description}</span>` : ""}<br/><a href="${projectPath}">Ver proyecto</a> · <a href="${mapsUrl}" target="_blank" rel="noreferrer">Abrir en Google Maps</a></div>`;
      const info = new window.google.maps.InfoWindow({ content });
      marker.addListener("click", () => info.open({ map, anchor: marker }));
    });
    if (mappableProjects.length > 1) map.fitBounds(bounds, 48);
  }, [compact, googleReady, mappableProjects]);

  if (googleReady && googleMapsApiKey) {
    return (
      <div
        ref={mapRef}
        className={compact ? "h-72 w-full bg-secondary" : "h-[520px] w-full bg-secondary"}
        aria-label="Google Maps with completed Iron Transformation installations"
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center border border-border bg-card px-6 text-center ${compact ? "h-72" : "h-[520px]"}`}
      aria-label="Google Maps configuration required"
    >
      <div className="max-w-md">
        <Navigation className="mx-auto mb-4 h-8 w-8 text-primary" />
        <p className="text-sm font-semibold uppercase tracking-widest text-foreground">
          Google Maps necesita configuración
        </p>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Añade una clave de Google Maps JavaScript API en Conexiones para ver aquí Google Maps real y los marcadores de tus trabajos.
        </p>
        {admin && (
          <p className="mt-3 text-xs text-muted-foreground">
            Los proyectos sin latitud y longitud no pueden colocarse en Google Maps.
          </p>
        )}
      </div>
    </div>
  );
}