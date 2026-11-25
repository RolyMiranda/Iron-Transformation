import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ConstructionRadarWork } from "@workspace/api-client-react";

export type LatLngPoint = { lat: number; lng: number };
export type MapBounds = { north: number; south: number; east: number; west: number };
export type MapMode = "markers" | "groups" | "heat";

type Props = {
  works: ConstructionRadarWork[];
  selectedId: number | null;
  mode: MapMode;
  drawing: boolean;
  polygon: LatLngPoint[];
  onSelect: (id: number) => void;
  onBoundsChange: (bounds: MapBounds) => void;
  onAddVertex: (point: LatLngPoint) => void;
};

// Score colours resolve from design-system chart tokens at runtime.
function token(name: string) {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value ? `hsl(${value})` : "gray";
}

export function scoreTone(score: number) {
  if (score >= 70) return "--chart-3";
  if (score >= 40) return "--chart-2";
  return "--muted-foreground";
}

export function pointInPolygon(point: LatLngPoint, polygon: LatLngPoint[]) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses = a.lat > point.lat !== b.lat > point.lat
      && point.lng < ((b.lng - a.lng) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lng;
    if (crosses) inside = !inside;
  }
  return inside;
}

const DEFAULT_CENTER: L.LatLngExpression = [27.95, -82.6];

export default function RadarMap({ works, selectedId, mode, drawing, polygon, onSelect, onBoundsChange, onAddVertex }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const polygonLayerRef = useRef<L.LayerGroup | null>(null);
  const callbacks = useRef({ onSelect, onBoundsChange, onAddVertex, drawing });
  callbacks.current = { onSelect, onBoundsChange, onAddVertex, drawing };
  const fittedRef = useRef(false);
  const [zoom, setZoom] = useState(10);

  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true, preferCanvas: true }).setView(DEFAULT_CENTER, 10);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors",
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    polygonLayerRef.current = L.layerGroup().addTo(map);
    const emit = () => {
      const b = map.getBounds();
      callbacks.current.onBoundsChange({ north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() });
    };
    map.on("moveend", emit);
    map.on("zoomend", () => setZoom(map.getZoom()));
    map.on("click", (event: L.LeafletMouseEvent) => {
      if (callbacks.current.drawing) callbacks.current.onAddVertex({ lat: event.latlng.lat, lng: event.latlng.lng });
    });
    mapRef.current = map;
    emit();
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const located = works.filter((w) => w.lat != null && w.lng != null);
    const ring = token("--foreground");

    if (mode === "heat") {
      for (const work of located) {
        L.circle([work.lat as number, work.lng as number], {
          radius: 250 + work.score * 8,
          stroke: false,
          fillColor: token(scoreTone(work.score)),
          fillOpacity: 0.12 + work.score / 600,
          interactive: false,
        }).addTo(layer);
      }
    } else if (mode === "groups") {
      const cell = 360 / 2 ** (map.getZoom() + 2);
      const groups = new Map<string, ConstructionRadarWork[]>();
      for (const work of located) {
        const key = `${Math.round((work.lat as number) / cell)}:${Math.round((work.lng as number) / cell)}`;
        groups.set(key, [...(groups.get(key) ?? []), work]);
      }
      for (const group of groups.values()) {
        const lat = group.reduce((s, w) => s + (w.lat as number), 0) / group.length;
        const lng = group.reduce((s, w) => s + (w.lng as number), 0) / group.length;
        const avg = group.reduce((s, w) => s + w.score, 0) / group.length;
        const marker = L.circleMarker([lat, lng], {
          radius: Math.min(28, 8 + Math.sqrt(group.length) * 4),
          color: ring,
          weight: 1,
          fillColor: token(scoreTone(avg)),
          fillOpacity: 0.8,
        }).addTo(layer);
        // Tooltip text is set via textContent-safe string: no user HTML is injected.
        marker.bindTooltip(`${group.length} permisos · puntaje medio ${Math.round(avg)}`, { sticky: true });
        marker.on("click", () => {
          if (callbacks.current.drawing) return;
          if (group.length === 1) callbacks.current.onSelect(group[0].id);
          else map.setView([lat, lng], Math.min(map.getZoom() + 2, 18));
        });
      }
    } else {
      for (const work of located) {
        const selected = work.id === selectedId;
        const marker = L.circleMarker([work.lat as number, work.lng as number], {
          radius: selected ? 11 : 7,
          color: ring,
          weight: selected ? 3 : 1,
          fillColor: token(scoreTone(work.score)),
          fillOpacity: 0.9,
        }).addTo(layer);
        const tip = document.createElement("span");
        tip.textContent = `${work.permitNumber} · ${work.score} · ${work.address}`;
        marker.bindTooltip(tip);
        marker.on("click", () => {
          if (!callbacks.current.drawing) callbacks.current.onSelect(work.id);
        });
      }
    }

    if (!fittedRef.current && located.length > 0) {
      fittedRef.current = true;
      map.fitBounds(L.latLngBounds(located.map((w) => [w.lat as number, w.lng as number] as L.LatLngTuple)), { padding: [24, 24], maxZoom: 13 });
    }
  }, [works, selectedId, mode, zoom]);

  useEffect(() => {
    const layer = polygonLayerRef.current;
    if (!layer) return;
    layer.clearLayers();
    if (polygon.length === 0) return;
    const color = token("--primary");
    const latlngs = polygon.map((p) => [p.lat, p.lng] as L.LatLngTuple);
    if (polygon.length >= 3) L.polygon(latlngs, { color, weight: 2, fillOpacity: 0.08, interactive: false }).addTo(layer);
    else L.polyline(latlngs, { color, weight: 2, dashArray: "4 4", interactive: false }).addTo(layer);
    for (const p of polygon) L.circleMarker([p.lat, p.lng], { radius: 4, color, fillOpacity: 1, interactive: false }).addTo(layer);
  }, [polygon]);

  useEffect(() => {
    const el = containerRef.current;
    if (el) el.style.cursor = drawing ? "crosshair" : "";
  }, [drawing]);

  return <div ref={containerRef} className="relative z-0 h-full min-h-80 w-full" data-testid="map-radar" />;
}
