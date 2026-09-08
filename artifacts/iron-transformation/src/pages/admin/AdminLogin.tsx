import { useState } from "react";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Lock, Eye, EyeOff } from "lucide-react";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export default function AdminLogin() {
  const [, setLocation] = useLocation();
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email || undefined, password }),
        credentials: "include",
      });
      if (res.ok) {
        window.sessionStorage.setItem("iron-admin-just-authenticated", "1");
        const requestedPath = new URLSearchParams(window.location.search).get("returnTo");
        // Only allow internal admin destinations. Never turn this redirect
        // parameter into an open redirect.
        const destination = requestedPath?.startsWith("/admin/") && requestedPath !== "/admin/login"
          ? requestedPath
          : "/admin";
        setLocation(destination);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? "No se pudo iniciar sesión");
      }
    } catch {
      setError("Error de red — revisa tu conexión");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        {/* Logo / brand */}
        <div className="mb-10 text-center">
          <div className="w-14 h-14 bg-primary flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-display font-bold uppercase tracking-tight">Administración</h1>
          <p className="text-muted-foreground text-sm mt-1">Iron Transformation — Clearwater, FL</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="uppercase tracking-widest text-xs font-bold">
              Correo del administrador <span className="text-muted-foreground normal-case tracking-normal">(opcional para acceso maestro)</span>
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="rounded-none border-border"
              placeholder="sales@irontransformation.com"
              autoComplete="username"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="uppercase tracking-widest text-xs font-bold">
              Contraseña del administrador
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="rounded-none border-border pr-10"
                placeholder="Ingresa la contraseña del administrador"
                autoFocus
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading || !password}
            className="w-full rounded-none uppercase tracking-widest text-xs font-bold h-11"
          >
            {loading ? "Iniciando sesión..." : "Ingresar"}
          </Button>
        </form>
      </div>
    </div>
  );
}
