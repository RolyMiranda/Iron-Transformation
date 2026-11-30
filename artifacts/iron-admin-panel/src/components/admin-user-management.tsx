import { useCallback, useEffect, useState } from "react";
import { Check, KeyRound, ShieldCheck, UserPlus, UserRound, UsersRound, X } from "lucide-react";
import { adminApiUrl, type AdminRole } from "@/lib/admin-api";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";

type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

type AdminUserManagementProps = {
  onSessionExpired: () => void;
};

type FormState = {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
};

const EMPTY_FORM: FormState = {
  name: "",
  email: "",
  password: "",
  role: "editor",
};

async function readError(response: Response, fallback: string): Promise<string> {
  const payload = (await response.json().catch(() => ({}))) as { error?: string };
  return payload.error ?? fallback;
}

export default function AdminUserManagement({ onSessionExpired }: AdminUserManagementProps) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [installerName, setInstallerName] = useState("Orlando");
  const [installerEmail, setInstallerEmail] = useState("orlando@irontransformation.com");
  const [installerSetupLink, setInstallerSetupLink] = useState("");

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(adminApiUrl("/admin/users"), {
        credentials: "include",
        cache: "no-store",
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (response.status === 403) {
        throw new Error("Solo un administrador completo puede gestionar usuarios.");
      }
      if (!response.ok) throw new Error(await readError(response, "No se pudieron cargar los usuarios."));
      setUsers((await response.json()) as AdminUser[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  }, [onSessionExpired]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(adminApiUrl("/admin/users"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response, "No se pudo crear la cuenta."));
      const created = (await response.json()) as AdminUser;
      setUsers((current) => [created, ...current]);
      setForm(EMPTY_FORM);
      setNotice(`La cuenta de ${created.name} quedó lista para iniciar sesión.`);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "No se pudo crear la cuenta.");
    } finally {
      setSaving(false);
    }
  };

  const updateUser = async (user: AdminUser, update: { role?: AdminRole; isActive?: boolean }) => {
    setUpdatingId(user.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(adminApiUrl(`/admin/users/${user.id}`), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(update),
      });
      if (response.status === 401) {
        onSessionExpired();
        return;
      }
      if (!response.ok) throw new Error(await readError(response, "No se pudo actualizar la cuenta."));
      const updated = (await response.json()) as AdminUser;
      setUsers((current) => current.map((item) => item.id === updated.id ? updated : item));
      setNotice(`Se actualizó la cuenta de ${updated.name}.`);
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "No se pudo actualizar la cuenta.");
    } finally {
      setUpdatingId(null);
    }
  };

  const inviteInstaller = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(adminApiUrl("/admin/users/invite-installer"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: installerName, email: installerEmail }),
      });
      if (response.status === 401) { onSessionExpired(); return; }
      if (!response.ok) throw new Error(await readError(response, "No se pudo crear la invitación."));
      const created = await response.json() as { id: number; name: string; email: string; setupToken: string };
      setUsers((current) => current.some((user) => user.id === created.id) ? current : [{ id: created.id, name: created.name, email: created.email, role: "installer", isActive: false, lastLoginAt: null, createdAt: new Date().toISOString() }, ...current]);
      const setupUrl = new URL(window.location.href);
      setupUrl.searchParams.set("setup", created.setupToken);
      setInstallerSetupLink(setupUrl.toString());
      setNotice("Cuenta de montador creada. Comparte este enlace de activación; vence en 48 horas.");
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : "No se pudo crear la invitación.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5" data-testid="admin-user-management">
      <section className="border border-primary/40 bg-card p-4 text-card-foreground sm:p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center border border-primary/40 bg-secondary text-primary"><UserPlus className="h-4 w-4" /></div>
          <div className="min-w-0"><p className="font-mono text-xs uppercase tracking-wide text-primary">Acceso de campo</p><h2 className="mt-1 text-lg font-semibold">Invitar a un montador</h2><p className="mt-1 text-sm leading-5 text-muted-foreground">La cuenta solo podrá abrir Montajes. El enlace privado de activación vence en 48 horas.</p></div>
        </div>
        <form onSubmit={inviteInstaller} className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <label className="block"><span className="mb-2 block text-sm font-semibold">Nombre</span><Input required minLength={2} value={installerName} onChange={(event) => setInstallerName(event.target.value)} placeholder="Nombre del montador" autoComplete="name" className="h-12 rounded-none text-sm" data-testid="input-installer-name" /></label>
          <label className="block"><span className="mb-2 block text-sm font-semibold">Correo de trabajo</span><Input required type="email" value={installerEmail} onChange={(event) => setInstallerEmail(event.target.value)} placeholder="correo@empresa.com" autoComplete="email" className="h-12 rounded-none text-sm" data-testid="input-installer-email" /></label>
          <div className="flex items-end"><Button disabled={saving} className="h-12 w-full rounded-none px-4 text-xs font-bold sm:w-auto" data-testid="button-invite-installer">{saving ? "Creando…" : "Crear invitación"}</Button></div>
        </form>
        {installerSetupLink && <div className="mt-4 space-y-3 border border-primary/40 bg-secondary p-3">
          <div><p className="text-sm font-semibold">Invitación lista para compartir</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Este enlace es de un solo uso y vence en 48 horas. Compártelo de forma privada.</p></div>
          <Input readOnly value={installerSetupLink} className="h-12 rounded-none bg-background text-xs" aria-label="Enlace de activación" data-testid="input-installer-setup-link" />
          <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(installerSetupLink)} className="h-11 w-full rounded-none px-3 text-xs sm:w-auto" data-testid="button-copy-installer-link">Copiar enlace</Button>
        </div>}
      </section>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center border border-[#c9a66b]/40 bg-[#292722] text-[#c9a66b]">
              <UserPlus className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Nueva cuenta</p>
              <h2 className="mt-1 text-lg font-medium text-[#f4ede3]">Agregar acceso al equipo</h2>
            </div>
          </div>

          <form onSubmit={handleCreate} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#8a8070]">Nombre</span>
              <input
                required
                minLength={2}
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                className="h-10 w-full border border-[#38342e] bg-[#1a1714] px-3 text-xs text-[#f4ede3] outline-none transition-colors focus:border-[#c9a66b]"
                placeholder="Nombre del colaborador"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#8a8070]">Email</span>
              <input
                required
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                className="h-10 w-full border border-[#38342e] bg-[#1a1714] px-3 text-xs text-[#f4ede3] outline-none transition-colors focus:border-[#c9a66b]"
                placeholder="nombre@empresa.com"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#8a8070]">
                <KeyRound className="h-3 w-3" /> Contraseña inicial
              </span>
              <input
                required
                type="password"
                minLength={12}
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                className="h-10 w-full border border-[#38342e] bg-[#1a1714] px-3 text-xs text-[#f4ede3] outline-none transition-colors focus:border-[#c9a66b]"
                placeholder="Mínimo 12 caracteres"
              />
            </label>

            <div>
              <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-[#8a8070]">Nivel de acceso</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {([
                  {
                    role: "admin" as const,
                    title: "Administrador",
                    detail: "Acceso completo, incluida la configuración del sistema.",
                  },
                  {
                    role: "editor" as const,
                    title: "Editor",
                    detail: "Proyectos, cotizaciones y contenido; sin configuración del sistema.",
                  },
                ]).map((option) => {
                  const selected = form.role === option.role;
                  return (
                    <button
                      key={option.role}
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, role: option.role }))}
                      aria-pressed={selected}
                      className={`border p-3 text-left transition-colors ${selected ? "border-[#c9a66b] bg-[#292722]" : "border-[#38342e] bg-[#1a1714] hover:border-[#c9a66b]/60"}`}
                    >
                      <span className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#f4ede3]">
                        {option.title}
                        {selected ? <Check className="h-3.5 w-3.5 text-[#c9a66b]" /> : <span className="h-3.5 w-3.5 rounded-full border border-[#5d574e]" />}
                      </span>
                      <span className="mt-2 block text-[10px] leading-4 text-[#8a8070]">{option.detail}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="flex h-11 w-full items-center justify-center gap-2 bg-[#c9a66b] px-4 text-[10px] font-bold uppercase tracking-[0.16em] text-[#1a1714] transition-colors hover:bg-[#dfbd82] disabled:cursor-wait disabled:opacity-50"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {saving ? "Creando cuenta..." : "Crear cuenta"}
            </button>
          </form>
        </section>

        <section className="border border-[#38342e] bg-[#242321] p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center border border-[#38342e] bg-[#292722] text-[#c9a66b]">
              <UsersRound className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#c9a66b]">Cuentas del panel</p>
              <h2 className="mt-1 text-lg font-medium text-[#f4ede3]">Accesos existentes</h2>
            </div>
          </div>

          {loading ? (
            <div className="mt-8 h-32 animate-pulse bg-[#1a1714]" />
          ) : users.length === 0 ? (
            <div className="mt-8 border border-dashed border-[#38342e] px-4 py-8 text-center text-xs text-[#8a8070]">No hay cuentas adicionales.</div>
          ) : (
            <div className="mt-6 space-y-3">
              {users.map((user) => (
                <div key={user.id} className={`border p-4 ${user.isActive ? "border-[#38342e] bg-[#1a1714]" : "border-[#5a3935] bg-[#241918]"}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <UserRound className="h-3.5 w-3.5 shrink-0 text-[#8a8070]" />
                        <p className="truncate text-sm font-semibold text-[#f4ede3]">{user.name}</p>
                        {!user.isActive && <span className="text-[8px] font-bold uppercase tracking-[0.12em] text-[#d4776f]">Inactivo</span>}
                      </div>
                      <p className="mt-1 truncate pl-5 text-[11px] text-[#8a8070]">{user.email}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <ShieldCheck className={`h-3.5 w-3.5 ${user.role === "admin" ? "text-[#c9a66b]" : "text-[#8a8070]"}`} />
                    <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#c9a66b]">{user.role === "admin" ? "Administrador" : user.role === "installer" ? "Montador" : "Editor"}</span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#38342e] pt-3">
                    <button
                      type="button"
                      disabled={updatingId === user.id}
                      onClick={() => void updateUser(user, { role: user.role === "admin" ? "editor" : "admin" })}
                      className="border border-[#38342e] px-3 py-2 text-[9px] font-bold uppercase tracking-[0.12em] text-[#c9a66b] transition-colors hover:border-[#c9a66b] disabled:opacity-50"
                      hidden={user.role === "installer"}
                    >
                      Cambiar a {user.role === "admin" ? "editor" : "administrador"}
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === user.id}
                      onClick={() => void updateUser(user, { isActive: !user.isActive })}
                      className={`flex items-center gap-1.5 border px-3 py-2 text-[9px] font-bold uppercase tracking-[0.12em] transition-colors disabled:opacity-50 ${user.isActive ? "border-[#5a3935] text-[#d4776f] hover:border-[#d4776f]" : "border-[#55765d] text-[#a9c7aa] hover:border-[#a9c7aa]"}`}
                    >
                      {user.isActive ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />}
                      {user.isActive ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="border border-[#38342e] bg-[#242321] px-4 py-3 text-[11px] leading-5 text-[#8a8070]">
        Las contraseñas se guardan cifradas y nunca se muestran en el panel. La cuenta maestra de emergencia sigue funcionando por separado.
      </div>

      {notice && <div className="border border-[#55765d]/70 bg-[#25332a] px-4 py-3 text-[11px] text-[#a9c7aa]" role="status">{notice}</div>}
      {error && <div className="border border-[#8a4743]/70 bg-[#38201e] px-4 py-3 text-[11px] text-[#e49a91]" role="alert">{error}</div>}
    </div>
  );
}