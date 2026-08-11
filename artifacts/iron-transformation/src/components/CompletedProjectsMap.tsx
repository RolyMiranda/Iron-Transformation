import { useEffect, useMemo, useRef, useState } from "react";
import { ExternalLink, MapPin, Navigation, Wrench } from "lucide-react";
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

function floridaPosition(latitude: number, longitude: number) {
  const x = Math.max(5, Math.min(95, ((longitude + 87.7) / 8) * 100));
  const y = Math.max(8, Math.min(92, ((31.1 - latitude) / 6.7) * 100));
  return { left: `${x}%`, top: `${y}%` };
}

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
    if (!googleReady || !mapRef.current || !window.google?.maps || !mappableProjects.length) return;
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
      const content = `<div style="max-width:220px;color:#171717"><strong>${(project.mapTitle || project.title).replace(/</g, "&lt;")}</strong><br/><span>${(project.mapAddress || project.city).replace(/</g, "&lt;")}</span></div>`;
      const info = new window.google.maps.InfoWindow({ content });
      marker.addListener("click", () => info.open({ map, anchor: marker }));
    });
    if (mappableProjects.length > 1) map.fitBounds(bounds, 48);
  }, [compact, googleReady, mappableProjects]);

  if (googleReady && googleMapsApiKey && mappableProjects.length) {
    return (
      <div
        ref={mapRef}
        className={compact ? "h-72 w-full bg-secondary" : "h-[520px] w-full bg-secondary"}
        aria-label="Map of completed Iron Transformation installations"
      />
    );
  }

  return (
    <div
      className={`relative overflow-hidden border border-border bg-[#20201f] ${compact ? "h-72" : "h-[520px]"}`}
      aria-label="Map of completed Iron Transformation installations in Florida"
    >
      <div className="absolute inset-0 opacity-50" style={{
        backgroundImage: "linear-gradient(rgba(214,171,92,.12) 1px, transparent 1px), linear-gradient(90deg, rgba(214,171,92,.12) 1px, transparent 1px)",
        backgroundSize: "48px 48px",
      }} />
      <div className="absolute left-[43%] top-[7%] h-[84%] w-[36%] rotate-[11deg] rounded-[45%_38%_48%_42%] border border-primary/30 bg-primary/5" />
      <div className="absolute left-5 top-5 text-[10px] font-bold uppercase tracking-[0.25em] text-primary/70">Florida installations</div>
      <div className="absolute bottom-5 left-5 flex items-center gap-2 text-xs text-muted-foreground">
        <Navigation className="h-3.5 w-3.5 text-primary" />
        {googleMapsApiKey ? "Loading Google Maps…" : "Add a Google Maps key for the interactive map"}
      </div>
      {mappableProjects.map((project) => (
        <a
          key={project.id}
          href={project.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${project.mapLatitude},${project.mapLongitude}`}
          target="_blank"
          rel="noreferrer"
          className="group absolute -translate-x-1/2 -translate-y-full"
          style={floridaPosition(project.mapLatitude!, project.mapLongitude!)}
          title={project.mapTitle || project.title}
        >
          <span className="block rounded-full bg-primary p-1.5 text-primary-foreground shadow-[0_0_0_5px_rgba(214,171,92,.18)] transition-transform group-hover:scale-125">
            <MapPin className="h-3.5 w-3.5" />
          </span>
          {!compact && (
            <span className="pointer-events-none absolute bottom-full left-1/2 mb-3 hidden w-44 -translate-x-1/2 border border-border bg-background px-3 py-2 text-center text-[11px] font-bold uppercase tracking-wider text-foreground shadow-xl group-hover:block">
              {project.mapTitle || project.title}
            </span>
          )}
        </a>
      ))}
      {!mappableProjects.length && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="max-w-xs text-center">
            <Wrench className="mx-auto mb-3 h-8 w-8 text-primary/60" />
            <p className="text-sm font-semibold uppercase tracking-widest text-foreground">No mapped installations yet</p>
            {admin && <p className="mt-2 text-xs text-muted-foreground">Add coordinates to a completed project to place it on the map.</p>}
          </div>
        </div>
      )}
      {mappableProjects.length > 0 && !compact && (
        <div className="absolute right-4 top-4 border border-border bg-background/90 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground backdrop-blur">
          Click a pin to open Google Maps <ExternalLink className="ml-1 inline h-3 w-3" />
        </div>
      )}
    </div>
  );
}