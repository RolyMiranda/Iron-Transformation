import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Link } from "wouter";
import { Alert, AlertDescription, AlertTitle } from "@workspace/iron-transformation-design-system/components/ui/alert";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import Wholesale from "@/pages/Wholesale";

export default function AdminWholesalePreview() {
  return (
    <div className="wholesale-theme flex flex-col gap-5 bg-wholesale-surface py-5 text-wholesale-foreground" data-testid="admin-wholesale-preview">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Alert className="flex-1 bg-wholesale-surface text-wholesale-foreground">
            <ShieldCheck />
            <AlertTitle>Private preview of the existing store</AlertTitle>
            <AlertDescription>
              This uses saved sheets from the same wholesale catalog. The cart is a simulation: it does not publish products, create orders, or process payments.
            </AlertDescription>
          </Alert>
          <Button asChild variant="outline" className="shrink-0">
            <Link href="/admin/technical-sheets"><ArrowLeft /> Back to ornaments</Link>
          </Button>
        </div>
      </div>
      <Wholesale previewMode />
    </div>
  );
}
