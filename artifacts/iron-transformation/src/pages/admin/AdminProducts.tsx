import { useState } from "react";
import { useListProducts, useDeleteProduct } from "@workspace/api-client-react";
import { Plus, Search, Edit, Trash2, Ruler } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import ProductForm from "@/components/admin/ProductForm";
import { useToast } from "@/hooks/use-toast";
import type { Product } from "@workspace/api-client-react";
import { printProductionDrawing } from "@/lib/printProductionDrawing";

export default function AdminProducts() {
  const [search, setSearch] = useState("");
  const { data: products, isLoading, refetch } = useListProducts({ search: search || undefined, includeInactive: true });
  const deleteProduct = useDeleteProduct();
  const { toast } = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [showOrnaments, setShowOrnaments] = useState(() => new URLSearchParams(window.location.search).get("view") === "ornaments");

  const openAdd = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (p: Product) => { setEditing(p); setFormOpen(true); };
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
        <Button onClick={openAdd} className="rounded-none uppercase tracking-widest text-xs font-bold gap-2">
           <Plus className="w-4 h-4" /> Agregar producto
        </Button>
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
          <Button
            type="button"
            variant={showOrnaments ? "default" : "outline"}
            onClick={() => setShowOrnaments(value => !value)}
            className="rounded-none text-[10px] uppercase tracking-widest gap-2"
          >
            <Ruler className="h-3.5 w-3.5" /> {showOrnaments ? "Todos" : "Adornos"}
          </Button>
        </div>

        <div className="overflow-x-auto">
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
                products?.filter(product => !showOrnaments || ["Decorative", "Ornamental"].includes(product.category) || !!product.technicalSpecs).map(product => (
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
                      {product.price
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
                        {product.pickupOnly && (
                          <span className="px-1.5 py-0.5 text-[9px] uppercase tracking-widest font-bold bg-primary/10 text-primary">Recogida</span>
                        )}
                        {product.inventoryQuantity != null && (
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
                          onClick={() => printProductionDrawing(product)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[9px] font-bold uppercase tracking-widest text-primary hover:bg-primary/10"
                          title="Generar ficha técnica y plano de producción"
                        >
                          <Ruler className="w-3.5 h-3.5" /> Ficha técnica
                        </button>
                        <button
                          onClick={() => openEdit(product)}
                          className="p-2 text-muted-foreground hover:text-primary transition-colors"
                          title="Editar producto"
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
