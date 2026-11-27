import { ArrowLeft, Eye, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import Shop from "@/pages/Shop";

export default function AdminShopPreview() {
  return (
    <div className="space-y-5" data-testid="admin-shop-preview">
      <header className="flex flex-col gap-4 border border-border bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center border border-primary/30 bg-primary/10 text-primary">
            <Eye className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Vista privada del escaparate</p>
            <h1 className="mt-1 text-2xl font-display font-bold uppercase tracking-tight sm:text-3xl">
              Vista previa de la tienda
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Revisa el escaparate antes de hacerlo público, con los productos activos y los borradores del canal de tienda.
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link href="/admin/products">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Volver a productos
          </Link>
        </Button>
      </header>

      <div className="flex items-start gap-3 border border-primary/30 bg-primary/5 p-4 text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="text-muted-foreground">
          Solo es accesible después de iniciar sesión en administración. Los borradores aparecen identificados y todavía no son visibles al público.
          Los botones de compra están desactivados; esta vista no publica cambios y Stripe permanece sin cambios.
        </p>
      </div>

      <div className="overflow-hidden border border-border bg-background">
        <Shop previewMode />
      </div>
    </div>
  );
}
