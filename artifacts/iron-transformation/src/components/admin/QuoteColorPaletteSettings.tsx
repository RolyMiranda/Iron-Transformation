import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import {
  getGetAdminQuoteColorPaletteQueryKey,
  getGetQuoteColorPaletteQueryKey,
  useGetAdminQuoteColorPalette,
  useUpdateAdminQuoteColorPalette,
  type QuoteColorOption,
} from "@workspace/api-client-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Checkbox } from "@workspace/iron-transformation-design-system/components/ui/checkbox";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";

const validHex = /^#[0-9a-f]{6}$/i;

export function QuoteColorPaletteSettings() {
  const queryClient = useQueryClient();
  const paletteQuery = useGetAdminQuoteColorPalette({
    query: {
      queryKey: getGetAdminQuoteColorPaletteQueryKey(),
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
  });
  const savePalette = useUpdateAdminQuoteColorPalette();
  const [colors, setColors] = useState<QuoteColorOption[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (paletteQuery.data && !isDirty) setColors(paletteQuery.data.colors);
  }, [paletteQuery.dataUpdatedAt, paletteQuery.data, isDirty]);

  const updateColor = (id: string, changes: Partial<QuoteColorOption>) => {
    setColors((current) => current.map((color) => color.id === id ? { ...color, ...changes } : color));
    setIsDirty(true);
    setSaved(false);
    setError("");
  };

  const addColor = () => {
    if (colors.length >= 24) return;
    const id = `finish-${crypto.randomUUID().slice(0, 8)}`;
    setColors((current) => [...current, {
      id,
      nameEn: "New finish",
      nameEs: "Nuevo acabado",
      hex: null,
      isActive: true,
    }]);
    setIsDirty(true);
    setSaved(false);
    setError("");
  };

  const removeColor = (id: string) => {
    setColors((current) => current.filter((color) => color.id !== id));
    setIsDirty(true);
    setSaved(false);
    setError("");
  };

  const handleSave = async () => {
    const ids = colors.map((color) => color.id.trim().toLowerCase());
    if (!colors.length || !colors.some((color) => color.isActive)) {
      setError("Mantén al menos un acabado activo.");
      return;
    }
    if (ids.some((id) => !id) || new Set(ids).size !== ids.length) {
      setError("Cada acabado necesita un identificador único.");
      return;
    }
    if (colors.some((color) =>
      !color.nameEn.trim()
      || !color.nameEs.trim()
      || (color.hex !== null && !validHex.test(color.hex.trim())),
    )) {
      setError("Completa ambos nombres y usa un hexadecimal válido como #2B2A28.");
      return;
    }

    setError("");
    try {
      const result = await savePalette.mutateAsync({
        data: {
          colors: colors.map((color) => ({
            ...color,
            id: color.id.trim(),
            nameEn: color.nameEn.trim(),
            nameEs: color.nameEs.trim(),
            hex: color.hex?.trim() || null,
          })),
        },
      });
      setColors(result.colors);
      setIsDirty(false);
      setSaved(true);
      queryClient.setQueryData(getGetAdminQuoteColorPaletteQueryKey(), result);
      await queryClient.invalidateQueries({ queryKey: getGetQuoteColorPaletteQueryKey() });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la paleta.");
    }
  };

  return (
    <section className="mt-6 border border-border bg-card p-5 text-card-foreground" data-testid="section-quote-color-palette">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold">Acabados disponibles</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Administra los acabados disponibles para nuevos trabajos. Los registros guardados conservan su selección original.
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={addColor} disabled={colors.length >= 24 || paletteQuery.isLoading} data-testid="button-add-quote-finish">
            <Plus className="mr-2 h-4 w-4" />
            Agregar
          </Button>
          <Button type="button" onClick={() => void handleSave()} disabled={!isDirty || savePalette.isPending || paletteQuery.isLoading} data-testid="button-save-quote-color-palette">
            <Save className="mr-2 h-4 w-4" />
            {savePalette.isPending ? "Guardando…" : "Guardar"}
          </Button>
        </div>
      </div>

      {paletteQuery.isLoading && (
        <p className="mt-4 text-sm text-muted-foreground" data-testid="status-quote-color-palette-loading">Cargando acabados…</p>
      )}
      {paletteQuery.isError && (
        <div className="mt-4 flex flex-wrap items-center gap-3 border border-destructive/40 bg-destructive/5 p-3 text-sm">
          <p className="text-destructive" data-testid="status-quote-color-palette-error">No se pudo cargar la paleta.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void paletteQuery.refetch()} data-testid="button-retry-quote-color-palette">
            Reintentar
          </Button>
        </div>
      )}

      {!paletteQuery.isLoading && !paletteQuery.isError && (
        <div className="mt-5 space-y-3">
          {colors.map((color) => (
            <div key={color.id} className="grid gap-3 border border-border p-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(10rem,.7fr)_auto_auto] md:items-end" data-testid={`row-quote-finish-${color.id}`}>
              <label className="block text-xs font-medium">
                Nombre en inglés
                <Input
                  className="mt-1"
                  value={color.nameEn}
                  maxLength={80}
                  onChange={(event) => updateColor(color.id, { nameEn: event.target.value })}
                  data-testid={`input-quote-finish-en-${color.id}`}
                />
              </label>
              <label className="block text-xs font-medium">
                Nombre en español
                <Input
                  className="mt-1"
                  value={color.nameEs}
                  maxLength={80}
                  onChange={(event) => updateColor(color.id, { nameEs: event.target.value })}
                  data-testid={`input-quote-finish-es-${color.id}`}
                />
              </label>
              <label className="block text-xs font-medium">
                Color hexadecimal
                <Input
                  className="mt-1 font-mono"
                  value={color.hex ?? ""}
                  maxLength={7}
                  placeholder="Sin color fijo"
                  onChange={(event) => updateColor(color.id, { hex: event.target.value.trim() || null })}
                  data-testid={`input-quote-finish-hex-${color.id}`}
                />
              </label>
              <label className="flex min-h-10 items-center gap-2 text-xs font-medium">
                <Checkbox
                  checked={color.isActive}
                  onCheckedChange={(checked) => updateColor(color.id, { isActive: checked === true })}
                  data-testid={`checkbox-quote-finish-active-${color.id}`}
                />
                Activo
              </label>
              <Button type="button" variant="ghost" size="icon" aria-label={`Eliminar ${color.nameEs}`} onClick={() => removeColor(color.id)} data-testid={`button-remove-quote-finish-${color.id}`}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {error && <p className="mt-4 text-sm text-destructive" role="alert" data-testid="status-quote-color-palette-save-error">{error}</p>}
      {saved && <p className="mt-4 text-sm text-primary" role="status" data-testid="status-quote-color-palette-saved">Paleta guardada.</p>}
    </section>
  );
}