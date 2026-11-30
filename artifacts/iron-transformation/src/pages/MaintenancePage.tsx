import { AlertTriangle, ArrowRight, Phone } from "lucide-react";
import { trackEvent } from "@/lib/analytics";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type MaintenancePageProps = {
  message?: string;
};

export default function MaintenancePage({ message }: MaintenancePageProps) {
  return (
    <main className="min-h-screen bg-[#242321] text-[#f4eee5] flex items-center justify-center px-6 py-16">
      <div className="w-full max-w-2xl text-center">
        <div className="mx-auto mb-10 flex h-16 w-16 items-center justify-center border border-[#c9a66b]/60 text-[#c9a66b]">
          <AlertTriangle className="h-7 w-7" strokeWidth={1.5} />
        </div>
        <p className="mb-5 text-xs font-bold uppercase tracking-[0.32em] text-[#c9a66b]">
          Iron Transformation
        </p>
        <h1 className="font-display text-4xl font-bold leading-tight sm:text-6xl">
          We&apos;ll be back shortly.
        </h1>
        <div className="mx-auto mt-7 max-w-xl border-y border-white/15 py-7">
          <p className="text-lg leading-8 text-[#d9d1c5]">
            {message}
          </p>
        </div>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 text-sm text-[#bdb3a5] sm:flex-row">
          <a
            href="tel:+18137972316"
            onClick={() => trackEvent("phone_click", { page_source: "maintenance", placement: "call_cta" })}
            className="inline-flex items-center gap-2 border border-[#c9a66b] px-5 py-3 font-bold uppercase tracking-[0.16em] text-[#c9a66b] transition-colors hover:bg-[#c9a66b] hover:text-[#242321]"
          >
            <Phone className="h-4 w-4" />
            Call the studio
          </a>
          <span className="hidden text-white/25 sm:inline">·</span>
          <span>Thank you for your patience.</span>
        </div>
        <a
          href={`${BASE}/admin/login`}
          className="mt-14 inline-flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/35 transition-colors hover:text-[#c9a66b]"
        >
          Admin access <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </main>
  );
}