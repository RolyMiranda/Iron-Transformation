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
            <p className="text-xs font-bold uppercase tracking-widest text-primary">Private storefront preview</p>
            <h1 className="mt-1 text-2xl font-display font-bold uppercase tracking-tight sm:text-3xl">
              Store preview
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              Review the existing store before publishing. Saved ornament sheets appear here beside prepared store products.
            </p>
          </div>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link href="/admin/products">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to products
          </Link>
        </Button>
      </header>

      <div className="flex items-start gap-3 border border-primary/30 bg-primary/5 p-4 text-sm">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <p className="text-muted-foreground">
          Only administrators can access this preview. Drafts are labeled and remain hidden from customers.
          Purchase actions are disabled; this view does not publish changes or alter Stripe.
        </p>
      </div>

      <div className="overflow-hidden border border-border bg-background">
        <Shop previewMode />
      </div>
    </div>
  );
}
