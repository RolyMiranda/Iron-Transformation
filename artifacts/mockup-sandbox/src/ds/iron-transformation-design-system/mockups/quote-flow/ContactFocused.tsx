import { ArrowRight, CheckCircle2, Mail, Sparkles } from "lucide-react";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";

export function ContactFocused() {
  return (
    <main className="min-h-screen bg-background px-5 py-8 text-foreground sm:px-10 sm:py-12">
      <section className="mx-auto max-w-5xl">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-primary">
            <Sparkles className="h-4 w-4" /> Solicitud de cotización
          </div>
          <span className="border border-border bg-card px-3 py-2 text-xs font-semibold text-muted-foreground">
            Sin medidas ni fotos para empezar
          </span>
        </div>
        <section className="overflow-hidden border border-border border-t-4 border-t-primary bg-card shadow-lg" aria-labelledby="quote-contact-title">
          <div className="grid lg:grid-cols-[0.82fr_1.18fr]">
            <div className="flex flex-col justify-between bg-foreground p-6 text-background sm:p-8 lg:p-10">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-primary">
                  <Mail className="h-4 w-4" /> Una breve conversación
                </div>
                <h1 id="quote-contact-title" className="mt-5 font-display text-4xl font-bold leading-[0.96] tracking-[-0.05em] sm:text-5xl">
                  Empecemos tu <em className="font-normal text-primary">cotización.</em>
                </h1>
                <p className="mt-5 max-w-md text-sm leading-6 text-background/75">
                  Cuéntanos lo básico. Nuestro equipo te ayuda con los siguientes pasos; los detalles pueden esperar.
                </p>
              </div>
              <div className="mt-8 flex items-start gap-3 border-t border-background/20 pt-5 text-sm leading-6 text-background/80">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span>Tu solicitud se guarda mientras completas el formulario.</span>
              </div>
            </div>
            <div className="p-5 sm:p-8 lg:p-10">
              <div className="grid gap-x-5 gap-y-5 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-foreground">Tipo de trabajo *</span>
                  <select className="h-12 w-full border border-input bg-background px-3 text-sm text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring" defaultValue="">
                    <option value="">Elige un proyecto…</option>
                    <option>Portón</option>
                    <option>Barandilla</option>
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-foreground">Nombre *</span>
                  <Input className="h-12 rounded-none" placeholder="Nombre completo" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-foreground">Teléfono *</span>
                  <Input className="h-12 rounded-none" placeholder="(813) 000-0000" />
                </label>
                <label className="block">
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-foreground">ZIP *</span>
                  <Input className="h-12 rounded-none" placeholder="33755" />
                </label>
                <label className="block sm:col-span-2">
                  <span className="mb-2 block text-xs font-bold uppercase tracking-[0.12em] text-foreground">Correo electrónico <span className="font-normal normal-case tracking-normal text-muted-foreground">(opcional)</span></span>
                  <Input className="h-12 rounded-none" placeholder="nombre@ejemplo.com" />
                </label>
              </div>
              <div className="mt-7 border-t border-border pt-6">
                <Button type="button" size="lg" className="min-h-14 w-full">
                  Solicitar mi cotización <ArrowRight />
                </Button>
                <p className="mt-3 text-center text-xs leading-5 text-muted-foreground">
                  Enviar es sencillo: empieza con los campos marcados con *.
                </p>
              </div>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}
