import { useCallback, useEffect, useState } from "react";
import { Image, Plus, RotateCcw, Save, Send, Trash2 } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Textarea } from "@workspace/iron-transformation-design-system/components/ui/textarea";
import { adminApiUrl } from "@/lib/admin-api";

type Hotspot = { id: string; label: string; category: string; productIds: number[]; x: number; y: number; visible: boolean };
type Scene = { id: string; title: string; imageUrl: string; hotspots: Hotspot[] };
type Config = { title: string; description: string; scenes: Scene[] };
type Version = { id: string; publishedAt: string; config: Config };
type State = { enabled: boolean; draft: Config; published: Config | null; versions: Version[] };
type Product = { id: number; name: string; category: string; isActive: boolean };

const emptyScene = (): Scene => ({ id: crypto.randomUUID(), title: "New scene", imageUrl: "", hotspots: [] });
const emptyHotspot = (): Hotspot => ({ id: crypto.randomUUID(), label: "Explore", category: "Gates", productIds: [], x: 50, y: 50, visible: true });

export default function ShowroomManagement({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [state, setState] = useState<State | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedScene, setSelectedScene] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const request = useCallback(async (path: string, init?: RequestInit) => {
    const response = await fetch(adminApiUrl(path), {
      ...init,
      credentials: "include",
      headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
    });
    if (response.status === 401) { onSessionExpired(); throw new Error("La sesión venció."); }
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      throw new Error(payload.error ?? "No se pudo guardar la configuración.");
    }
    return response.json();
  }, [onSessionExpired]);

  const load = useCallback(async () => {
    setError("");
    try {
      const [config, productList] = await Promise.all([
        request("/admin/showroom"),
        request("/products?includeInactive=true"),
      ]);
      setState(config as State);
      setProducts(productList as Product[]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo cargar el showroom.");
    }
  }, [request]);
  useEffect(() => { void load(); }, [load]);

  const updateDraft = (updater: (draft: Config) => Config) =>
    setState((current) => current ? { ...current, draft: updater(current.draft) } : current);
  const updateScene = (index: number, patch: Partial<Scene>) => updateDraft((draft) => ({
    ...draft, scenes: draft.scenes.map((scene, i) => i === index ? { ...scene, ...patch } : scene),
  }));
  const updateHotspot = (sceneIndex: number, hotspotIndex: number, patch: Partial<Hotspot>) =>
    updateDraft((draft) => ({ ...draft, scenes: draft.scenes.map((scene, i) => i !== sceneIndex ? scene : {
      ...scene, hotspots: scene.hotspots.map((hotspot, j) => j === hotspotIndex ? { ...hotspot, ...patch } : hotspot),
    }) }));

  const mutate = async (path: string, method: string, body?: unknown, message?: string) => {
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await request(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
      setState(result as State);
      if (message) setNotice(message);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Ocurrió un error.");
    } finally { setBusy(false); }
  };

  if (!state) return <section className="space-y-4"><h1 className="text-2xl font-semibold">Showroom virtual</h1>{error ? <p role="alert" className="text-destructive">{error}</p> : <p className="text-muted-foreground">Cargando configuración…</p>}<Button variant="outline" onClick={() => void load()}>Actualizar</Button></section>;
  const scene = state.draft.scenes[selectedScene];

  return (
    <section className="space-y-6" data-testid="showroom-management">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-widest text-primary">Contenido</p><h1 className="mt-2 text-2xl font-semibold">Showroom virtual</h1><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Edita escenas y puntos interactivos. Los productos se vinculan al catálogo actual.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => void mutate("/admin/showroom", "PUT", state.draft, "Borrador guardado.")}><Save />Guardar borrador</Button>
          <Button disabled={busy} onClick={() => void mutate("/admin/showroom/publish", "POST", undefined, "Cambios publicados.")}><Send />Publicar</Button>
        </div>
      </header>
      {error && <p role="alert" className="border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="border border-primary/40 bg-primary/10 p-3 text-sm">{notice}</p>}
      <label className="flex items-center gap-3 border border-border bg-card p-4 text-sm">
        <input type="checkbox" checked={state.enabled} onChange={(event) => void mutate("/admin/showroom/status", "PATCH", { enabled: event.target.checked }, event.target.checked ? "Showroom activado." : "Showroom desactivado.")} />
        Mostrar showroom publicado en el sitio
      </label>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,0.9fr)]">
        <div className="space-y-5">
          <div className="grid gap-4 border border-border bg-card p-5">
            <label className="space-y-1.5 text-sm font-medium">Título<Input value={state.draft.title} onChange={(e) => updateDraft((draft) => ({ ...draft, title: e.target.value }))} /></label>
            <label className="space-y-1.5 text-sm font-medium">Descripción<Textarea value={state.draft.description} onChange={(e) => updateDraft((draft) => ({ ...draft, description: e.target.value }))} rows={3} /></label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {state.draft.scenes.map((item, index) => <Button key={item.id} size="sm" variant={index === selectedScene ? "default" : "outline"} onClick={() => setSelectedScene(index)}>{item.title}</Button>)}
            <Button size="sm" variant="outline" onClick={() => { updateDraft((draft) => ({ ...draft, scenes: [...draft.scenes, emptyScene()] })); setSelectedScene(state.draft.scenes.length); }}><Plus />Agregar escena</Button>
          </div>
          {scene && <div className="space-y-4 border border-border bg-card p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1.5 text-sm font-medium">Nombre de escena<Input value={scene.title} onChange={(e) => updateScene(selectedScene, { title: e.target.value })} /></label>
              <label className="space-y-1.5 text-sm font-medium">URL de imagen de fondo<Input value={scene.imageUrl} placeholder="/images/showroom-entrance.png" onChange={(e) => updateScene(selectedScene, { imageUrl: e.target.value })} /></label>
            </div>
            {scene.imageUrl && <div className="relative overflow-hidden border border-border" style={{ aspectRatio: "16 / 9" }}><img src={scene.imageUrl} alt="" className="h-full w-full object-cover" />{scene.hotspots.map((point) => <span key={point.id} className="absolute -translate-x-1/2 -translate-y-1/2 border-2 border-background bg-primary px-2 py-1 text-xs text-primary-foreground" style={{ left: `${point.x}%`, top: `${point.y}%` }}>{point.label}</span>)}</div>}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => updateScene(selectedScene, { hotspots: [...scene.hotspots, emptyHotspot()] })}><Plus />Agregar punto</Button>
              <Button variant="outline" onClick={() => { if (state.draft.scenes.length <= 1) return; updateDraft((draft) => ({ ...draft, scenes: draft.scenes.filter((_, i) => i !== selectedScene) })); setSelectedScene(Math.max(0, selectedScene - 1)); }}><Trash2 />Eliminar escena</Button>
            </div>
            {scene.hotspots.map((point, index) => <div key={point.id} className="space-y-3 border border-border p-4">
              <div className="flex justify-between"><strong className="text-sm">Punto {index + 1}</strong><Button size="icon" variant="ghost" aria-label="Eliminar punto" onClick={() => updateScene(selectedScene, { hotspots: scene.hotspots.filter((_, i) => i !== index) })}><Trash2 /></Button></div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs">Etiqueta<Input value={point.label} onChange={(e) => updateHotspot(selectedScene, index, { label: e.target.value })} /></label>
                <label className="space-y-1 text-xs">Categoría del catálogo<Input value={point.category} onChange={(e) => updateHotspot(selectedScene, index, { category: e.target.value })} /></label>
                <label className="space-y-1 text-xs">X (%)<Input type="number" min="0" max="100" value={point.x} onChange={(e) => updateHotspot(selectedScene, index, { x: Number(e.target.value) })} /></label>
                <label className="space-y-1 text-xs">Y (%)<Input type="number" min="0" max="100" value={point.y} onChange={(e) => updateHotspot(selectedScene, index, { y: Number(e.target.value) })} /></label>
              </div>
              <fieldset className="max-h-36 space-y-2 overflow-auto border-t border-border pt-3"><legend className="px-1 text-xs font-semibold">Productos vinculados (opcional)</legend>{products.filter((product) => product.category.toLowerCase() === point.category.toLowerCase()).map((product) => <label key={product.id} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={point.productIds.includes(product.id)} onChange={(e) => updateHotspot(selectedScene, index, { productIds: e.target.checked ? [...point.productIds, product.id] : point.productIds.filter((id) => id !== product.id) })} />{product.name}</label>)}</fieldset>
            </div>)}
          </div>}
        </div>
        <aside className="space-y-4 border border-border bg-card p-5">
          <div className="flex items-center gap-2"><Image className="h-4 w-4 text-primary" /><h2 className="font-semibold">Versiones publicadas</h2></div>
          {state.versions.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay versiones guardadas.</p> : state.versions.map((version, index) => <div key={version.id} className="flex items-center justify-between gap-3 border-t border-border py-3"><div><p className="text-sm font-medium">Versión {state.versions.length - index}</p><p className="text-xs text-muted-foreground">{new Date(version.publishedAt).toLocaleString()}</p></div><Button size="sm" variant="outline" disabled={busy} onClick={() => void mutate("/admin/showroom/restore", "POST", { versionId: version.id }, "Versión restaurada.")}><RotateCcw />Restaurar</Button></div>)}
          <div className="border-t border-border pt-4 text-xs text-muted-foreground"><p>Productos disponibles en el catálogo: {products.filter((product) => product.isActive).length}</p><p className="mt-2">El showroom puede desactivarse sin cambiar la Home ni las páginas actuales.</p></div>
        </aside>
      </div>
    </section>
  );
}
