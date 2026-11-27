import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import Wholesale from "@/pages/Wholesale";

export default function AdminWholesalePreview() {
  return (
    <div className="flex flex-col gap-5 py-5" data-testid="admin-wholesale-preview">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Alert className="flex-1">
            <ShieldCheck />
            <AlertTitle>Vista privada de la tienda existente</AlertTitle>
            <AlertDescription>
              Usa las fichas guardadas en el mismo catálogo mayorista. El carrito es una simulación: no publica productos, crea pedidos ni procesa pagos.
            </AlertDescription>
          </Alert>
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/admin/technical-sheets"><ArrowLeft /> Volver a ornamentos</Link>
          </Button>
        </div>
      </div>
      <Wholesale previewMode />
    </div>
  );
}
