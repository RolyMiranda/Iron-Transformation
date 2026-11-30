import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";
import { Lock, Eye, EyeOff } from "lucide-react";
import { shouldOpenQuotesOnDailyLogin } from "@/lib/dailyAdminQuotesLanding";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

export default function AdminLogin() {
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [setupPassword, setSetupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [setupComplete, setSetupComplete] = useState(false);
  const setupToken = new URLSearchParams(window.location.search).get("setup");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (setupToken) {
        if (setupPassword !== confirmPassword) {
          setError("Las contraseñas no coinciden.");
          return;
        }
        if (setupPassword.length < 6) {
          setError("La contraseña debe tener al menos 6 caracteres.");
          return;
        }
        let setupResponse: Response;
        try {
          setupResponse = await fetch(`${BASE}/api/admin/setup-password`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ token: setupToken, password: setupPassword }),
          });
        } catch {
          setError("No se pudo conectar con el servidor. Revisa tu conexión e inténtalo otra vez.");
          return;
        }
        const setupData = await setupResponse.json().catch(() => ({})) as { error?: string };
        if (!setupResponse.ok) {
          setError(setupData.error ?? "No se pudo activar la cuenta.");
          return;
        }
        setSetupComplete(true);
        return;
      }
      const res = await fetch(`${BASE}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email || undefined, password }),
        credentials: "include",
      });
      if (res.ok) {
        queryClient.clear();
        const loginData = await res.json().catch(() => ({})) as {
          account?: "master" | { id?: number; email?: string; role?: string };
        };
        window.sessionStorage.setItem("iron-admin-just-authenticated", "1");
        const requestedPath = new URLSearchParams(window.location.search).get("returnTo");
        const account = loginData.account;
        const dailyLandingAccount = account === "master"
          ? "master"
          : account && account.role !== "installer" && Number.isInteger(account.id)
            ? `admin-${account.id}`
            : null;
        const firstDailyLogin = dailyLandingAccount
          ? shouldOpenQuotesOnDailyLogin(dailyLandingAccount)
          : false;
        // Only allow internal admin destinations. Never turn this redirect
        // parameter into an open redirect.
        const destination = (requestedPath === "/admin" || requestedPath?.startsWith("/admin?") || requestedPath?.startsWith("/admin/")) && requestedPath !== "/admin/login"
          ? requestedPath
          : firstDailyLogin ? "/admin/quotes" : "/admin";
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
          <h1 className="text-2xl font-display font-bold uppercase tracking-tight">{setupToken ? "Activa tu acceso de montador" : "Administración"}</h1>
          <p className="text-muted-foreground text-sm mt-1">{setupToken ? "Crea una contraseña para acceder únicamente a Montajes." : "Iron Transformation — Clearwater, FL"}</p>
        </div>

        {setupComplete ? (
          <div className="space-y-4 border border-border bg-card p-5 text-center">
            <p className="text-sm font-semibold">La contraseña quedó configurada.</p>
            <Button type="button" onClick={() => setLocation("/admin/login")} className="w-full rounded-none uppercase tracking-widest text-xs font-bold h-11">Ir al inicio de sesión</Button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {!setupToken && <div className="space-y-2">
            <Label htmlFor="email" className="uppercase tracking-widest text-xs font-bold">
              Correo de acceso <span className="text-muted-foreground normal-case tracking-normal">(opcional para acceso maestro)</span>
            </Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="rounded-none border-border"
              placeholder="nombre@irontransformation.com"
              autoComplete="username"
            />
          </div>}
          <div className="space-y-2">
            <Label htmlFor="password" className="uppercase tracking-widest text-xs font-bold">
              {setupToken ? "Nueva contraseña (mínimo 6 caracteres)" : "Contraseña del administrador"}
            </Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                value={setupToken ? setupPassword : password}
                onChange={e => setupToken ? setSetupPassword(e.target.value) : setPassword(e.target.value)}
                className="rounded-none border-border pr-10"
                placeholder={setupToken ? "Mínimo 6 caracteres" : "Ingresa la contraseña del administrador"}
                autoFocus
                autoComplete={setupToken ? "new-password" : "current-password"}
                minLength={setupToken ? 6 : undefined}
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
          {setupToken && <div className="space-y-2">
            <Label htmlFor="confirm-password" className="uppercase tracking-widest text-xs font-bold">Confirmar contraseña</Label>
            <Input id="confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="rounded-none border-border" autoComplete="new-password" minLength={6} required />
            {setupToken && <p className="text-xs text-muted-foreground">Si el enlace venció o ya se utilizó, pide al administrador que genere uno nuevo.</p>}
          </div>}

          {error && (
            <div className="bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={loading || (setupToken ? !setupPassword || !confirmPassword : !password)}
            className="w-full rounded-none uppercase tracking-widest text-xs font-bold h-11"
          >
            {loading ? setupToken ? "Activando cuenta..." : "Iniciando sesión..." : setupToken ? "Guardar contraseña" : "Ingresar"}
          </Button>
        </form>
        )}
      </div>
    </div>
  );
}
