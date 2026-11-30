import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Product } from "@workspace/api-client-react";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@workspace/iron-transformation-design-system/components/ui/alert-dialog";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@workspace/iron-transformation-design-system/components/ui/select";
import { Separator } from "@workspace/iron-transformation-design-system/components/ui/separator";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@workspace/iron-transformation-design-system/components/ui/sheet";
import { Skeleton } from "@workspace/iron-transformation-design-system/components/ui/skeleton";
import { Slider } from "@workspace/iron-transformation-design-system/components/ui/slider";
import { Switch } from "@workspace/iron-transformation-design-system/components/ui/switch";
import { ChevronsRight, MapPin, Pencil, Plus, Save, X } from "lucide-react";
import { productMatchesHotspot } from "./model";
import type { ProductPresentation, ShowroomData, ShowroomHotspot } from "./model";
import { withShowroomFamilyPins } from "./membership";
import { PublicFooterContext } from "@/components/layout/PublicLayout";

const ENDPOINT = "/api/admin/showroom/pins-editor";
const FAMILIES = ["Gates", "Doors", "Railings", "Lighting", "Fencing"];

type SourceProduct = Product & { showroomPinId?: string; showroomPinIds?: string[]; showroomSubcategory?: string };
type EditorResponse = { revision: string; config: ShowroomData };

class EditorError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

async function call(method: "GET" | "POST", body?: unknown): Promise<EditorResponse> {
  const res = await fetch(ENDPOINT, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new EditorError(typeof json?.error === "string" ? json.error : `HTTP ${res.status}`, res.status);
  return json as EditorResponse;
}

/** Polls the admin session; re-checks on window focus so login/logout in another tab is picked up. */
function useIsFullAdmin() {
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    let alive = true;
    const check = () => {
      fetch("/api/admin/me", { credentials: "include" })
        .then(async (r) => (r.ok ? r.json() : null))
        .then((j) => { if (alive) setAdmin(Boolean(j && (j.account === "master" || j.account?.role === "admin"))); })
        .catch(() => { if (alive) setAdmin(false); });
    };
    check();
    window.addEventListener("focus", check);
    return () => { alive = false; window.removeEventListener("focus", check); };
  }, []);
  return admin;
}

function pinKey(sceneId: string, pinId: string) { return `${sceneId}:${pinId}`; }

type Props = {
  spanish: boolean;
  currentSceneId: string;
  products: Product[];
  productsLoading: boolean;
  /** Called when the editor selects a room so the live view can show it. */
  onSceneSelect?: (sceneId: string) => void;
  /** Pass the editor config to replace the live showroom; null restores the public data. */
  onConfigChange: (config: ShowroomData | null) => void;
  onSaved: () => void;
};

export function LivePinEditor({ spanish, currentSceneId, products, productsLoading, onSceneSelect, onConfigChange, onSaved }: Props) {
  const t = (en: string, es: string) => (spanish ? es : en);
  const publicLayout = useContext(PublicFooterContext);
  const navbarHeight = publicLayout?.navbarHeight ?? 94;
  const isAdmin = useIsFullAdmin();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [revision, setRevision] = useState("");
  const [config, setConfig] = useState<ShowroomData | null>(null);
  const [membership, setMembership] = useState<Map<number, string[]>>(new Map());
  const [changedScenes, setChangedScenes] = useState<Set<string>>(new Set());
  const [changedProducts, setChangedProducts] = useState<Set<number>>(new Set());
  const [sceneId, setSceneId] = useState("");
  const [pinId, setPinId] = useState("");
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const onConfigRef = useRef(onConfigChange);
  onConfigRef.current = onConfigChange;

  const dirty = changedScenes.size > 0 || changedProducts.size > 0;

  const close = useCallback(() => {
    setOpen(false);
    setCollapsed(false);
    setConfig(null);
    setMembership(new Map());
    setChangedScenes(new Set());
    setChangedProducts(new Set());
    onConfigRef.current(null);
  }, []);

  useEffect(() => { if (config) onConfigRef.current(config); }, [config]);
  useEffect(() => { if (!isAdmin && config) { close(); setError(t("Your admin session ended. Unsaved pin edits were discarded.", "Tu sesión de administrador terminó. Se descartaron los cambios sin guardar.")); } }, [isAdmin]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    const guardLink = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
      const url = new URL(link.href, window.location.href);
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (!window.confirm(spanish ? "Hay cambios de pines sin guardar. ¿Salir y descartarlos?" : "There are unsaved pin edits. Leave and discard them?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", guard);
    document.addEventListener("click", guardLink, true);
    return () => {
      window.removeEventListener("beforeunload", guard);
      document.removeEventListener("click", guardLink, true);
    };
  }, [dirty, spanish]);

  const initMembership = (cfg: ShowroomData) => {
    const presentations = new Map((cfg.productPresentations ?? []).map((p) => [p.productId, p]));
    const map = new Map<number, string[]>();
    for (const product of products as SourceProduct[]) {
      const manual = presentations.get(product.id)?.pinIds;
      if (manual !== undefined) { map.set(product.id, [...manual]); continue; }
      const ids = new Set<string>([...(product.showroomPinIds ?? []), ...(product.showroomPinId ? [product.showroomPinId] : [])]);
      const effective = {
        id: product.id,
        category: product.category,
        showroomSubcategory: product.showroomSubcategory || presentations.get(product.id)?.subcategory,
        showroomPinId: product.showroomPinId,
        showroomPinIds: product.showroomPinIds,
      };
      // Same rule the public pins use: explicit ids, legacy subcategory and category inference.
      for (const scene of cfg.scenes) for (const h of scene.hotspots) {
        const key = pinKey(scene.id, h.id);
        if (productMatchesHotspot(effective, withShowroomFamilyPins({ ...h, showroomPinId: key }, cfg.scenes))) ids.add(key);
      }
      map.set(product.id, [...ids]);
    }
    return map;
  };

  const enter = async () => {
    setError(""); setSuccess(""); setLoading(true); setOpen(true);
    try {
      const res = await call("GET");
      setRevision(res.revision);
      setConfig(res.config);
      setMembership(initMembership(res.config));
      const first = res.config.scenes.find((s) => s.id === currentSceneId) ?? res.config.scenes[0];
      setSceneId(first?.id ?? "");
      if (first) onSceneSelect?.(first.id);
      setPinId(first?.hotspots[0]?.id ?? "");
    } catch (e) {
      setOpen(false);
      setError(e instanceof EditorError && (e.status === 401 || e.status === 403)
        ? t("Admin access is required to edit pins.", "Se requiere acceso de administrador para editar pines.")
        : `${t("Pins could not be loaded", "No se pudieron cargar los pines")}: ${(e as Error).message}`);
    } finally { setLoading(false); }
  };

  const scene = config?.scenes.find((s) => s.id === sceneId);
  const pin = scene?.hotspots.find((h) => h.id === pinId);
  const fullPin = pin ? pinKey(sceneId, pin.id) : "";

  const updatePin = (patch: Partial<ShowroomHotspot>) => {
    if (!config || !pin) return;
    setConfig({ ...config, scenes: config.scenes.map((s) => s.id !== sceneId ? s : { ...s, hotspots: s.hotspots.map((h) => h.id === pin.id ? { ...h, ...patch } : h) }) });
    setChangedScenes((c) => new Set(c).add(sceneId));
  };

  const addPin = (custom: boolean) => {
    if (!config || !scene) return;
    const name = custom ? "Custom" : newName.trim();
    if (!name) return;
    const id = crypto.randomUUID();
    const hotspot: ShowroomHotspot = { id, label: name, labelI18n: { en: name, es: custom ? "Personalizado" : name }, category: pin?.category || FAMILIES[0], subcategory: name, productIds: [], x: 50, y: 50, visible: true };
    setConfig({ ...config, scenes: config.scenes.map((s) => s.id === sceneId ? { ...s, hotspots: [...s.hotspots, hotspot] } : s) });
    setChangedScenes((c) => new Set(c).add(sceneId));
    setPinId(id);
    setNewName("");
  };

  const toggleProduct = (productId: number, checked: boolean) => {
    if (!config || !pin) return;
    const current = membership.get(productId) ?? [];
    const nextIds = checked ? [...new Set([...current, fullPin])] : current.filter((id) => id !== fullPin);
    setMembership((m) => new Map(m).set(productId, nextIds));
    setChangedProducts((c) => new Set(c).add(productId));
    const presentations = config.productPresentations ?? [];
    const exists = presentations.some((p) => p.productId === productId);
    const nextPresentations: ProductPresentation[] = exists
      ? presentations.map((p) => p.productId === productId ? { ...p, pinIds: nextIds } : p)
      : [...presentations, { productId, pinIds: nextIds }];
    setConfig({
      ...config,
      productPresentations: nextPresentations,
      scenes: config.scenes.map((s) => s.id !== sceneId ? s : {
        ...s,
        hotspots: s.hotspots.map((h) => {
          if (h.id !== pin.id) return h;
          const ids = h.productIds.filter((id) => id !== productId);
          return { ...h, productIds: checked ? [...ids, productId] : ids };
        }),
      }),
    });
    setChangedScenes((c) => new Set(c).add(sceneId));
  };

  const save = async () => {
    if (!config) return;
    setSaving(true); setError("");
    try {
      await call("POST", {
        revision,
        scenes: config.scenes.filter((s) => changedScenes.has(s.id)).map((s) => ({ id: s.id, hotspots: s.hotspots })),
        assignments: [...changedProducts].map((productId) => ({ productId, pinIds: membership.get(productId) ?? [] })),
      });
      close();
      onSaved();
      setSuccess(t("Pins saved and published.", "Pines guardados y publicados."));
    } catch (e) {
      const status = e instanceof EditorError ? e.status : 0;
      if (status === 401 || status === 403) {
        close();
        setError(t("Your admin session is no longer valid. Edits were not saved.", "Tu sesión de administrador ya no es válida. Los cambios no se guardaron."));
      } else if (status === 409) {
        setError(t("Someone published newer pins. Cancel and reopen the editor to load the latest version.", "Alguien publicó pines más recientes. Cancela y vuelve a abrir el editor para cargar la versión actual."));
      } else {
        setError(`${t("Save failed", "No se pudo guardar")}: ${(e as Error).message}`);
      }
    } finally { setSaving(false); }
  };

  const requestCancel = () => { if (dirty) setConfirmCancel(true); else close(); };

  const productList = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = products.filter((p) => !q || `${p.name} ${p.category}`.toLowerCase().includes(q));
    return list.sort((a, b) => Number((membership.get(b.id) ?? []).includes(fullPin)) - Number((membership.get(a.id) ?? []).includes(fullPin)));
  }, [products, query, membership, fullPin]);

  if (!isAdmin && !error && !success) return null;

  return (
    <>
      <div className="fixed bottom-4 left-4 z-50 flex max-w-sm flex-col gap-2">
        {error && !open && (
          <Alert variant="destructive">
            <AlertTitle>{t("Pin editor", "Editor de pines")}</AlertTitle>
            <AlertDescription className="flex items-start justify-between gap-2">{error}<Button size="icon" variant="ghost" aria-label={t("Dismiss", "Cerrar")} onClick={() => setError("")}><X /></Button></AlertDescription>
          </Alert>
        )}
        {success && (
          <Alert>
            <AlertTitle>{t("Published", "Publicado")}</AlertTitle>
            <AlertDescription className="flex items-start justify-between gap-2">{success}<Button size="icon" variant="ghost" aria-label={t("Dismiss", "Cerrar")} onClick={() => setSuccess("")}><X /></Button></AlertDescription>
          </Alert>
        )}
        {isAdmin && !open && (
          <Button data-testid="button-edit-pins" onClick={enter} disabled={loading || productsLoading}><Pencil />{productsLoading ? t("Loading products...", "Cargando productos...") : t("Edit pins", "Editar pines")}</Button>
        )}
        {open && collapsed && (
          <Button data-testid="button-expand-pin-editor" onClick={() => setCollapsed(false)}><Pencil />{t("Show pin editor", "Mostrar editor de pines")}{dirty ? ` (${t("unsaved", "sin guardar")})` : ""}</Button>
        )}
      </div>

      <Sheet open={open && !collapsed} modal={false} onOpenChange={(next) => { if (!next) requestCancel(); }}>
        <SheetContent side="right" overlayClassName="hidden" className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md" style={{ top: navbarHeight, height: `calc(100dvh - ${navbarHeight}px)` }} onInteractOutside={(e) => e.preventDefault()}>
          <SheetHeader>
            <SheetTitle>{t("Edit pins", "Editar pines")}</SheetTitle>
            <Button variant="outline" size="sm" className="self-start" onClick={() => setCollapsed(true)}><ChevronsRight />{t("Hide panel to view room", "Ocultar panel para ver la sala")}</Button>
            <SheetDescription>{t("Changes show live in the room. Nothing is published until you save.", "Los cambios se ven en vivo en la sala. Nada se publica hasta que guardes.")}</SheetDescription>
          </SheetHeader>

          {loading || !config ? (
            <div className="flex flex-col gap-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-40 w-full" /></div>
          ) : (
            <>
              {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-2">
                  <Label>{t("Room", "Sala")}</Label>
                  <Select value={sceneId} onValueChange={(v) => { setSceneId(v); onSceneSelect?.(v); setPinId(config.scenes.find((s) => s.id === v)?.hotspots[0]?.id ?? ""); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{config.scenes.map((s) => <SelectItem key={s.id} value={s.id}>{(spanish ? s.nameI18n?.es : s.nameI18n?.en) || s.title}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label>{t("Pin", "Pin")}</Label>
                  <Select value={pinId} onValueChange={setPinId}>
                    <SelectTrigger><SelectValue placeholder={t("Select", "Elegir")} /></SelectTrigger>
                    <SelectContent>{scene?.hotspots.map((h) => <SelectItem key={h.id} value={h.id}>{(spanish ? h.labelI18n?.es : h.labelI18n?.en) || h.label}{h.visible ? "" : ` (${t("hidden", "oculto")})`}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex gap-2">
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("New pin name", "Nombre del nuevo pin")} />
                <Button variant="outline" onClick={() => addPin(false)} disabled={!newName.trim()}><Plus />{t("Add", "Agregar")}</Button>
                <Button variant="outline" onClick={() => addPin(true)}><MapPin />Custom</Button>
              </div>

              <Separator />

              {!pin ? (
                <p className="text-sm text-muted-foreground">{t("This room has no pins yet. Add one above.", "Esta sala aún no tiene pines. Agrega uno arriba.")}</p>
              ) : (
                <div className="flex flex-col gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-2"><Label htmlFor="pin-en">{t("Label (EN)", "Nombre (EN)")}</Label>
                      <Input id="pin-en" value={pin.labelI18n?.en ?? pin.label} onChange={(e) => updatePin({ label: e.target.value, labelI18n: { en: e.target.value, es: pin.labelI18n?.es ?? pin.label } })} /></div>
                    <div className="flex flex-col gap-2"><Label htmlFor="pin-es">{t("Label (ES)", "Nombre (ES)")}</Label>
                      <Input id="pin-es" value={pin.labelI18n?.es ?? pin.label} onChange={(e) => updatePin({ labelI18n: { en: pin.labelI18n?.en ?? pin.label, es: e.target.value } })} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-2"><Label>{t("Family", "Familia")}</Label>
                      <Select value={pin.category} onValueChange={(v) => updatePin({ category: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>{[...new Set([...FAMILIES, pin.category])].map((f) => <SelectItem key={f} value={f}>{f === "Doors" ? t("Entrance Doors", "Puertas de entrada") : f}</SelectItem>)}</SelectContent>
                      </Select></div>
                    <div className="flex flex-col gap-2"><Label htmlFor="pin-sub">{t("Subcategory", "Subcategoría")}</Label>
                      <Input id="pin-sub" value={pin.subcategory ?? ""} onChange={(e) => updatePin({ subcategory: e.target.value || undefined })} /></div>
                  </div>
                  <p className="text-sm text-muted-foreground">{t("Doors means entrance doors. Pedestrian Doors is a separate pin for pedestrian gates. Assign both only when the work truly belongs in both.", "Doors corresponde a puertas de entrada. Pedestrian Doors es un pin separado para portones peatonales. Asigna ambos solo cuando el trabajo realmente corresponda a los dos.")}</p>
                  {(["x", "y"] as const).map((axis) => (
                    <div key={axis} className="flex flex-col gap-2">
                      <Label htmlFor={`pin-${axis}`}>{axis === "x" ? t("Horizontal position (%)", "Posición horizontal (%)") : t("Vertical position (%)", "Posición vertical (%)")}</Label>
                      <div className="flex items-center gap-3">
                        <Slider className="flex-1" min={0} max={100} step={0.5} value={[pin[axis]]} onValueChange={([v]) => updatePin({ [axis]: v })} aria-label={axis.toUpperCase()} />
                        <Input id={`pin-${axis}`} className="w-20" type="number" min={0} max={100} step={0.5} value={pin[axis]} onChange={(e) => updatePin({ [axis]: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })} />
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between">
                    <Label htmlFor="pin-visible">{t("Visible to visitors", "Visible para visitantes")}</Label>
                    <Switch id="pin-visible" checked={pin.visible} onCheckedChange={(v) => updatePin({ visible: v })} />
                  </div>

                  <Separator />
                  <div className="flex items-center justify-between">
                    <Label>{t("Products in this pin", "Productos en este pin")}</Label>
                    <Badge variant="secondary">{products.filter((p) => (membership.get(p.id) ?? []).includes(fullPin)).length}</Badge>
                  </div>
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Search products", "Buscar productos")} />
                  <div className="flex max-h-80 flex-col gap-1 overflow-y-auto">
                    {productList.length === 0 && <p className="text-sm text-muted-foreground">{t("No matching products.", "No hay productos que coincidan.")}</p>}
                    {productList.map((p) => {
                      const checked = (membership.get(p.id) ?? []).includes(fullPin);
                      return (
                        <label key={p.id} className="flex cursor-pointer items-center gap-3 rounded-md p-2 hover:bg-muted">
                          <Checkbox checked={checked} onCheckedChange={(v) => toggleProduct(p.id, v === true)} />
                          {p.imageUrls?.[0] ? <img src={p.imageUrls[0]} alt="" className="h-10 w-10 rounded-sm object-cover" /> : <div className="h-10 w-10 rounded-sm bg-muted" />}
                          <span className="flex min-w-0 flex-col"><span className="truncate text-sm">{p.name}</span><span className="text-xs text-muted-foreground">{p.category} · {(membership.get(p.id) ?? []).length} {t("pins", "pines")}</span></span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-background pt-2 sm:flex-row">
                <Button variant="outline" className="flex-1" onClick={requestCancel} disabled={saving}>{t("Cancel", "Cancelar")}</Button>
                <Button className="flex-1" onClick={save} disabled={!dirty || saving}><Save />{saving ? t("Publishing...", "Publicando...") : t("Save and publish pins", "Guardar y publicar pines")}</Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmCancel} onOpenChange={setConfirmCancel}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Discard pin edits?", "¿Descartar cambios de pines?")}</AlertDialogTitle>
            <AlertDialogDescription>{t("Your unsaved changes will be lost and the room returns to the published pins.", "Se perderán los cambios sin guardar y la sala vuelve a los pines publicados.")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Keep editing", "Seguir editando")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmCancel(false); close(); }}>{t("Discard", "Descartar")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
