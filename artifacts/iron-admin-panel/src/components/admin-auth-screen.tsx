import { useState } from "react";
import { Eye, EyeOff, LockKeyhole, ShieldCheck } from "lucide-react";
import { loginAdmin } from "@/lib/admin-api";

type AdminAuthScreenProps = {
  onAuthenticated: () => void;
  notice?: string;
};

export function AdminAuthLoading() {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#1a1714] px-6 text-[#f4ede3]">
      <div className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]" role="status">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#c9a66b]" />
        Comprobando acceso
      </div>
    </div>
  );
}

export default function AdminAuthScreen({ onAuthenticated, notice }: AdminAuthScreenProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      await loginAdmin(email, password);
      onAuthenticated();
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="admin-noise flex min-h-[100dvh] items-center justify-center bg-[#1a1714] px-5 py-10 text-[#f4ede3] sm:px-8">
      <div className="w-full max-w-[430px]">
        <div className="mb-8 flex items-center gap-3 border-b border-[#38342e] pb-5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center bg-[#c9a66b] text-[#1a1714]">
            <LockKeyhole className="h-5 w-5" strokeWidth={1.7} />
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em]">Iron Transformation</p>
            <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[#716a5f]">Operations cockpit</p>
          </div>
        </div>

        <section className="border border-[#38342e] bg-[#242321] p-6 shadow-[0_18px_55px_rgba(0,0,0,0.35)] sm:p-8">
          <div className="mb-7">
            <div className="flex items-center gap-2 text-[#c9a66b]">
              <ShieldCheck className="h-4 w-4" strokeWidth={1.6} />
              <p className="text-[9px] font-bold uppercase tracking-[0.2em]">Acceso privado</p>
            </div>
            <h1 className="mt-3 text-2xl font-medium tracking-[-0.04em] text-[#f4ede3]">Inicia sesión para continuar</h1>
            <p className="mt-2 text-[12px] leading-5 text-[#8a8070]">
              Este espacio contiene herramientas internas del estudio y actividad anónima del sitio.
            </p>
          </div>

          {notice && (
            <div className="mb-5 border border-[#c9a66b]/50 bg-[#292722] px-4 py-3 text-[11px] leading-5 text-[#c9a66b]" role="status" data-testid="status-auth-notice">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <label className="block">
              <span className="mb-2 block text-[9px] font-bold uppercase tracking-[0.17em] text-[#8a8070]">
                Correo del administrador
              </span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="sales@irontrasnformation.com"
                autoComplete="username"
                className="h-11 w-full border border-[#38342e] bg-[#1a1714] px-3 text-sm text-[#f4ede3] outline-none transition-colors placeholder:text-[#5d574e] focus:border-[#c9a66b]"
                data-testid="input-admin-email"
              />
              <span className="mt-1.5 block text-[10px] text-[#716a5f]">Opcional para el acceso maestro.</span>
            </label>

            <label className="block">
              <span className="mb-2 block text-[9px] font-bold uppercase tracking-[0.17em] text-[#8a8070]">
                Contraseña
              </span>
              <span className="relative block">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Ingresa tu contraseña"
                  autoComplete="current-password"
                  required
                  className="h-11 w-full border border-[#38342e] bg-[#1a1714] px-3 pr-11 text-sm text-[#f4ede3] outline-none transition-colors placeholder:text-[#5d574e] focus:border-[#c9a66b]"
                  data-testid="input-admin-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center text-[#716a5f] hover:text-[#f4ede3]"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>

            {error && (
              <div className="border border-[#b84b43]/60 bg-[#3a211f] px-4 py-3 text-[11px] leading-5 text-[#e18a82]" role="alert" data-testid="state-auth-error">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !password}
              className="flex h-11 w-full items-center justify-center bg-[#c9a66b] px-4 text-[10px] font-bold uppercase tracking-[0.18em] text-[#1a1714] transition-colors hover:bg-[#d7b97f] disabled:cursor-not-allowed disabled:opacity-50"
              data-testid="button-admin-login"
            >
              {loading ? "Iniciando sesión..." : "Ingresar al panel"}
            </button>
          </form>
        </section>

        <p className="mt-5 text-center font-mono text-[9px] uppercase tracking-[0.15em] text-[#5d574e]">
          Sesión protegida · Iron Transformation
        </p>
      </div>
    </main>
  );
}