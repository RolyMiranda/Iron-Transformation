import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";

export function ContactCurrent() {
  return (
    <main className="min-h-screen bg-background px-6 py-8 text-foreground sm:px-10">
      <section className="mx-auto max-w-6xl">
        <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
          <span aria-hidden="true">✉</span> Una breve conversación
        </div>
        <h1 className="mt-4 max-w-2xl font-display text-4xl font-bold leading-[0.95] tracking-[-0.065em] sm:text-5xl">
          Enviar una solicitud rápida
        </h1>
        <p className="mt-5 max-w-lg text-sm leading-6 text-muted-foreground">
          Empieza con tu nombre, teléfono, ZIP y tipo de trabajo. El correo, las fotos, las medidas y la descripción son opcionales.
        </p>
        <div className="mt-5 border border-border bg-card px-4 py-3 text-xs leading-5 text-muted-foreground" role="note">
          Guardamos un borrador mientras completas el formulario para que el equipo pueda continuar ayudándote si sales antes de enviarlo.
        </div>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <label className="block">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Tipo de trabajo *</span>
            <select className="h-12 w-full border border-input bg-background px-3 text-sm text-foreground" defaultValue="">
              <option value="">Tipo de trabajo…</option>
              <option>Portón</option>
              <option>Barandilla</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Nombre *</span>
            <Input className="h-12 rounded-none" placeholder="Nombre completo *" />
          </label>
          <label className="block">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Teléfono *</span>
            <Input className="h-12 rounded-none" placeholder="(813) 000-0000" />
          </label>
          <label className="block">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">ZIP *</span>
            <Input className="h-12 rounded-none" placeholder="33755" />
          </label>
          <label className="block sm:col-span-2 lg:col-span-2">
            <span className="mb-2 block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Correo electrónico (opcional)</span>
            <Input className="h-12 rounded-none" placeholder="nombre@ejemplo.com" />
          </label>
        </div>
      </section>
    </main>
  );
}
