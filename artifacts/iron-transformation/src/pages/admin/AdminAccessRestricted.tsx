import { Link } from "wouter";
import { ArrowLeft, Lock } from "lucide-react";

export default function AdminAccessRestricted() {
  return (
    <section className="mx-auto flex min-h-[min(32rem,calc(100vh-12rem))] max-w-2xl items-center justify-center">
      <div className="w-full border border-border bg-card p-8 text-center shadow-sm sm:p-12">
        <div className="mx-auto flex h-14 w-14 items-center justify-center bg-primary/[0.1] text-primary">
          <Lock className="h-7 w-7" aria-hidden="true" />
        </div>
        <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.28em] text-primary">
          Acceso restringido
        </p>
        <h1 className="mt-3 text-2xl font-display font-bold tracking-tight sm:text-3xl">
          Solo el super administrador puede entrar aquí
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-6 text-muted-foreground">
          Esta sección permite configurar integraciones, APIs, mantenimiento y copias de seguridad.
          Solicita al super administrador que realice estos cambios.
        </p>
        <Link
          href="/admin"
          className="mx-auto mt-8 inline-flex items-center gap-2 bg-primary px-5 py-3 text-xs font-bold uppercase tracking-[0.16em] text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Volver al dashboard
        </Link>
      </div>
    </section>
  );
}