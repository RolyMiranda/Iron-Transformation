import { useEffect } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { useShopStatus } from "@/hooks/useShopStatus";

export default function ShopAvailabilityGate({ children }: { children: React.ReactNode }) {
  const { data, isLoading } = useShopStatus();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && data?.shopEnabled === false) {
      // Keep a direct URL useful without exposing a stale shop screen.
      setLocation("/");
    }
  }, [data?.shopEnabled, isLoading, setLocation]);

  if (isLoading || data?.shopEnabled !== false) return <>{children}</>;

  return (
    <div className="min-h-screen bg-background px-6 pt-40 pb-24">
      <div className="mx-auto max-w-xl border border-border bg-card p-10 text-center">
        <ShoppingBag className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-6 text-4xl font-display font-bold uppercase tracking-tight">The collection is taking a pause.</h1>
        <p className="mt-4 text-muted-foreground">
          Custom ironwork consultations are still available. Contact the studio and we will help with your project.
        </p>
        <Link href="/quote" className="mt-8 inline-flex items-center gap-2 bg-primary px-6 py-4 text-xs font-bold uppercase tracking-widest text-primary-foreground">
          Get a free quote <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}