import { useState } from "react";
import { useListProducts, useDeleteProduct, useListOrnamentTechnicalSheets } from "@workspace/api-client-react";
import { Plus, Search, Edit, Trash2, Eye } from "lucide-react";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ProductForm from "@/components/admin/ProductForm";
import { useToast } from "@/hooks/use-toast";
import type { Product } from "@workspace/api-client-react";

export default function AdminProducts() {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const { data: products, isLoading, isError, refetch } = useListProducts({ search: search || undefined, includeInactive: true });
  const { data: technicalSheets } = useListOrnamentTechnicalSheets();
  const deleteProduct = useDeleteProduct();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);

  const openAdd = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (p: Product) => {
    const sheet = technicalSheets?.find((item) => item.relatedProductId === p.id);
    if (sheet && /ornament/i.test(p.category)) {
      setLocation(`/admin/technical-sheets?edit=${sheet.id}`);
      return;
    }
    setEditing(p);
    setFormOpen(true);
  };
  const closeForm = () => { setFormOpen(false); setEditing(null); refetch(); };

  const handleDelete = (product: Product) => {
    if (!confirm(`¿Eliminar "${product.name}"? Esta acción no se puede deshacer.`)) return;
    deleteProduct.mutate(
      { slug: product.slug ?? String(product.id) },
      {
        onSuccess: () => {
          toast({ title: "Producto eliminado", description: product.name });
          refetch();
        },
        onError: (err) => {
          toast({ title: "Error al eliminar el producto", description: err.message, variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-display font-bold uppercase tracking-tight">Catálogo de productos</h1>
          <p className="text-muted-foreground">Administra productos estándar y plantillas.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => setLocation("/admin/shop-preview")} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
            <Eye className="w-4 h-4" /> Vista previa de tienda
          </Button>
          <Button onClick={openAdd} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
             <Plus className="w-4 h-4" /> Agregar producto
          </Button>
        </div>
      </div>

      <div className="bg-card border border-border">
        <div className="p-4 border-b border-border flex items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Buscar productos..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 h-10 bg-background border-border rounded-none focus-visible:ring-primary"
            />
          </div>
        </div>

        <div className="divide-y divide-border sm:hidden" data-testid="mobile-product-list">
          {isLoading ? (
            <div className="space-y-3 p-4" aria-label="Cargando productos">
              {[0, 1, 2].map((item) => <div key={item} className="h-24 animate-pulse bg-secondary" />)}
            </div>
          ) : isError ? (
            <div className="p-6 text-center">
              <p className="text-sm text-destructive">No se pudieron cargar los productos.</p>
              <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => void refetch()}>Reintentar</Button>
            </div>
          ) : products?.length === 0 ? (
            <div className="p-6 text-center">
              <p className="mb-3 text-sm text-muted-foreground">No se encontraron productos.</p>
              <Button type="button" variant="outline" size="sm" onClick={openAdd}>Agregar producto</Button>
            </div>
          ) : products?.map((product) => (
            <article key={product.id} className="flex min-w-0 gap-3 p-4" data-testid={`mobile-product-card-${product.id}`}>
              <div className="h-16 w-16 shrink-0 overflow-hidden border border-border bg-secondary">
                {product.imageUrls?.[0]
                  ? <img src={product.imageUrls[0]} alt="" className="h-full w-full object-cover" />
                  : <div className="grid h-full place-items-center text-xs text-muted-foreground">Sin imagen</div>}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="break-words text-sm font-bold">{product.name}</h2>
                    <p className="mt-1 break-words text-xs text-muted-foreground">{product.material} · {product.finish}</p>
                  </div>
                  <span className={`shrink-0 px-2 py-1 text-[9px] font-bold uppercase tracking-widest ${product.isActive ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}>
                    {product.isActive ? "Activo" : "Borrador"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-mono font-bold">
                    {product.isUpcoming
                      ? "Próximamente"
                      : product.price
                        ? `$${product.price.toLocaleString()}`
                        : product.pricePerFt
                          ? `$${product.pricePerFt}/ft`
                          : "Cotización"}
                  </span>
                  <span className="text-primary">{product.category} · {product.style}</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {product.isFeatured && <span className="bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-primary">Destacado</span>}
                  {product.isShopItem && <span className="bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Tienda</span>}
                  {product.isUpcoming && <span className="bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Próximamente</span>}
                  {product.pickupOnly && <span className="bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Recogida</span>}
                  {!product.isUpcoming && product.inventoryQuantity != null && <span className="bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Stock: {product.inventoryQuantity}</span>}
                  {product.isCustom && <span className="bg-secondary px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Personalizado</span>}
                </div>
                <div className="mt-3 flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => openEdit(product)} aria-label={`Editar ${product.name}`}>
                    <Edit className="h-4 w-4" />{/ornament/i.test(product.category) && technicalSheets?.some((sheet) => sheet.relatedProductId === product.id) ? "Editar ficha" : "Editar"}
                  </Button>
                  <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => handleDelete(product)} aria-label={`Eliminar ${product.name}`}>
                    <Trash2 className="h-4 w-4" />Eliminar
                  </Button>
                </div>
              </div>
            </article>
          ))}
        </div>

        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase tracking-widest text-muted-foreground border-b border-border bg-background/50">
              <tr>
                <th className="px-6 py-4 font-bold">Producto</th>
                <th className="px-6 py-4 font-bold">Categoría y estilo</th>
                <th className="px-6 py-4 font-bold">Precios</th>
                <th className="px-6 py-4 font-bold">Indicadores</th>
                <th className="px-6 py-4 font-bold">Estado</th>
                <th className="px-6 py-4 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-muted-foreground">Cargando productos...</td></tr>
              ) : isError ? (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-destructive">No se pudieron cargar los productos. <Button type="button" variant="outline" size="sm" className="ml-2" onClick={() => void refetch()}>Reintentar</Button></td></tr>
              ) : products?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <p className="text-muted-foreground mb-3">No se encontraron productos.</p>
                    <button onClick={openAdd} className="text-primary text-xs uppercase tracking-widest font-bold hover:underline">
                       Agrega tu primer producto →
                    </button>
                  </td>
                </tr>
              ) : (
                products?.map(product => (
                  <tr key={product.id} className="hover:bg-secondary/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-secondary flex-shrink-0 border border-border overflow-hidden">
                          {product.imageUrls?.[0]
                            ? <img src={product.imageUrls[0]} alt="" className="w-full h-full object-cover" />
                            : <div className="w-full h-full flex items-center justify-center text-muted-foreground text-xs">—</div>
                          }
                        </div>
                        <div>
                          <div className="font-bold">{product.name}</div>
                          <div className="text-xs text-muted-foreground truncate max-w-[200px]">{product.material} · {product.finish}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold uppercase tracking-widest text-[10px] text-primary">{product.category}</div>
                      <div className="text-muted-foreground">{product.style}</div>
                    </td>
                    <td className="px-6 py-4 font-mono text-sm">
                       {product.isUpcoming
                         ? <span className="text-primary italic">Próximamente / Coming soon</span>
                         : product.price
                        ? `$${product.price.toLocaleString()}`
                        : product.pricePerFt
                          ? `$${product.pricePerFt}/ft`
                          : <span className="text-muted-foreground italic">Cotización</span>
                      }
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {product.isFeatured && (
                          <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-primary/10 text-primary">Featured</span>
                        )}
                        {product.isShopItem && (
                          <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-blue-500/10 text-blue-400">Shop</span>
                        )}
                         {product.isUpcoming && (
                           <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-amber-500/10 text-amber-400">Próximamente</span>
                         )}
                        {product.pickupOnly && (
                          <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-primary/10 text-primary">Recogida</span>
                        )}
                         {!product.isUpcoming && product.inventoryQuantity != null && (
                          <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-secondary text-muted-foreground">
                            Stock: {product.inventoryQuantity}
                          </span>
                        )}
                        {product.isCustom && (
                          <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-secondary text-muted-foreground">Personalizado</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex px-2 py-1 text-[10px] uppercase tracking-widest font-bold ${
                        product.isActive ? 'bg-green-500/10 text-green-500' : 'bg-secondary text-muted-foreground'
                      }`}>
                        {product.isActive ? 'Active' : 'Draft'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => openEdit(product)}
                          className="p-2 text-muted-foreground hover:text-primary transition-colors"
                          title={/ornament/i.test(product.category) && technicalSheets?.some((sheet) => sheet.relatedProductId === product.id) ? "Editar ficha técnica y ventas" : "Editar producto"}
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          className="p-2 text-muted-foreground hover:text-destructive transition-colors"
                          onClick={() => handleDelete(product)}
                          title="Eliminar producto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ProductForm open={formOpen} onClose={closeForm} product={editing} />
    </div>
  );
}
