import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Check, Copy, Edit3, KeyRound, ShieldCheck, UserCog, UserPlus, UsersRound, X } from "lucide-react";
import { Badge } from "@workspace/iron-transformation-design-system/components/ui/badge";
import { Button } from "@workspace/iron-transformation-design-system/components/ui/button";
import { Input } from "@workspace/iron-transformation-design-system/components/ui/input";
import { Label } from "@workspace/iron-transformation-design-system/components/ui/label";

const BASE = import.meta.env.BASE_URL?.replace(/\/$/, "") || "";

type AdminRole = "admin" | "editor";

type AdminUser = {
  id: number;
  name: string;
  email: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

type UserForm = {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
  isActive: boolean;
};

const EMPTY_FORM: UserForm = {
  name: "",
  email: "",
  password: "",
  role: "editor",
  isActive: true,
};

async function responseError(response: Response, fallback: string) {
  const payload = await response.json().catch(() => ({})) as { error?: string };
  return payload.error || fallback;
}

function formatDate(value: string | null) {
  if (!value) return "Nunca ha iniciado sesión";
  return new Intl.DateTimeFormat("es-US", { dateStyle: "medium" }).format(new Date(value));
}

export default function AdminUserManagement() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [form, setForm] = useState<UserForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [installerName, setInstallerName] = useState("Orlando");
  const [installerEmail, setInstallerEmail] = useState("orlando@irontransformation.com");
  const [installerSetupLink, setInstallerSetupLink] = useState("");
  const [invitingInstaller, setInvitingInstaller] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${BASE}/api/admin/users`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error(await responseError(response, "No se pudieron cargar los usuarios."));
      const loadedUsers = await response.json() as (Omit<AdminUser, "role"> & { role: AdminRole | "installer" })[];
      setUsers(loadedUsers.filter((user) => user.role !== "installer") as AdminUser[]);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  }, []);

  const inviteInstaller = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setInvitingInstaller(true);
    setError("");
    setNotice("");
    setInstallerSetupLink("");
    try {
      const response = await fetch(`${BASE}/api/admin/users/invite-installer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: installerName, email: installerEmail }),
      });
      if (!response.ok) throw new Error(await responseError(response, "No se pudo generar el enlace de acceso."));
      const result = await response.json() as { setupToken: string; expiresInHours: number };
      const link = new URL(`${BASE}/admin/login`, window.location.origin);
      link.searchParams.set("setup", result.setupToken);
      setInstallerSetupLink(link.toString());
      setNotice(`Enlace de activación generado. Vence en ${result.expiresInHours} horas. Compártelo directamente con el montador.`);
    } catch (inviteError) {
      setError(inviteError instanceof Error ? inviteError.message : "No se pudo generar el enlace de acceso.");
    } finally {
      setInvitingInstaller(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError("");
    setNotice("");
  };

  const startEdit = (user: AdminUser) => {
    setEditingId(user.id);
    setForm({
      name: user.name,
      email: user.email,
      password: "",
      role: user.role,
      isActive: user.isActive,
    });
    setError("");
    setNotice("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");

    try {
      const isEditing = editingId !== null;
      const body = isEditing
        ? {
            name: form.name,
            email: form.email,
            role: form.role,
            isActive: form.isActive,
            ...(form.password ? { password: form.password } : {}),
          }
        : form;
      const response = await fetch(`${BASE}/api/admin/users${isEditing ? `/${editingId}` : ""}`, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!response.ok) throw new Error(await responseError(response, isEditing ? "No se pudo actualizar la cuenta." : "No se pudo crear la cuenta."));

      const saved = await response.json() as AdminUser;
      setUsers((current) => isEditing
        ? current.map((user) => user.id === saved.id ? saved : user)
        : [saved, ...current]);
      setNotice(isEditing ? `La cuenta de ${saved.name} fue actualizada.` : `La cuenta de ${saved.name} fue creada.`);
      setEditingId(null);
      setForm(EMPTY_FORM);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la cuenta.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8" data-testid="admin-user-management">
      <section className="relative overflow-hidden border border-border bg-card p-6 sm:p-8">
        <div className="pointer-events-none absolute right-0 top-0 h-full w-1/3 bg-[linear-gradient(120deg,transparent,hsl(var(--primary)/0.12))]" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-3 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.28em] text-primary">
              <UserCog className="h-3.5 w-3.5" /> Administración
            </p>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Usuarios y acceso</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              Crea cuentas para tu equipo y decide quién puede administrar configuraciones del sistema.
            </p>
            <div className="mt-4 border border-border bg-background/70 p-3 text-sm leading-5" role="note" data-testid="admin-access-security-guidance">
              <strong className="block">Recomendación de seguridad</strong>
              <span className="text-muted-foreground">
                Usa una cuenta individual para cada persona y reserva el acceso maestro para emergencias. El panel permite cuentas individuales, pero aún no ofrece verificación en dos pasos; conviene añadir MFA antes de depender de estas cuentas para datos reales de clientes.
              </span>
            </div>
          </div>
          {editingId !== null && (
            <Button type="button" variant="outline" onClick={startCreate} className="rounded-none">
              <UserPlus className="mr-2 h-4 w-4" /> Nueva cuenta
            </Button>
          )}
        </div>
      </section>

      <section className="border border-border bg-card p-5 sm:p-6" data-testid="installer-invitation">
        <div className="mb-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Acceso de campo</p>
          <h2 className="mt-1 text-lg font-bold">Invitar a un montador</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">La cuenta solo podrá entrar a Montajes. Se genera un enlace privado de un solo uso que vence en 48 horas; no se envía por correo.</p>
        </div>
        <form onSubmit={inviteInstaller} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2"><Label htmlFor="installer-name">Nombre</Label><Input id="installer-name" required minLength={2} value={installerName} onChange={(event) => setInstallerName(event.target.value)} className="rounded-none" /></div>
          <div className="space-y-2"><Label htmlFor="installer-email">Correo</Label><Input id="installer-email" required type="email" value={installerEmail} onChange={(event) => setInstallerEmail(event.target.value)} className="rounded-none" /></div>
          <Button type="submit" disabled={invitingInstaller} className="h-11 rounded-none sm:col-span-2">{invitingInstaller ? "Generando enlace…" : "Generar enlace de activación"}</Button>
        </form>
        {installerSetupLink && <div className="mt-4 space-y-3 border border-border bg-background p-4">
          <Label htmlFor="installer-setup-link">Enlace de activación</Label>
          <Input id="installer-setup-link" readOnly value={installerSetupLink} onFocus={(event) => event.currentTarget.select()} className="rounded-none font-mono text-xs" />
          <Button type="button" variant="outline" onClick={() => void navigator.clipboard.writeText(installerSetupLink)} className="rounded-none"><Copy className="mr-2 h-4 w-4" />Copiar enlace</Button>
        </div>}
        {notice && <p className="mt-4 text-sm text-primary" role="status">{notice}</p>}
        {error && <p className="mt-4 text-sm text-destructive" role="alert">{error}</p>}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <section className="border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center bg-primary/10 text-primary">
              {editingId === null ? <UserPlus className="h-4 w-4" /> : <Edit3 className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                {editingId === null ? "Nueva cuenta" : "Editar cuenta"}
              </p>
              <h2 className="mt-1 text-lg font-bold">{editingId === null ? "Agregar usuario" : "Actualizar usuario"}</h2>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="admin-user-name">Nombre</Label>
              <Input
                id="admin-user-name"
                required
                minLength={2}
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                placeholder="Nombre del colaborador"
                className="rounded-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-user-email">Correo electrónico</Label>
              <Input
                id="admin-user-email"
                required
                type="email"
                value={form.email}
                onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                placeholder="nombre@empresa.com"
                className="rounded-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="admin-user-password">
                <span className="inline-flex items-center gap-2"><KeyRound className="h-3.5 w-3.5" /> Contraseña</span>
              </Label>
              <Input
                id="admin-user-password"
                required={editingId === null}
                type="password"
                minLength={12}
                value={form.password}
                onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                placeholder={editingId === null ? "Mínimo 12 caracteres" : "Dejar vacío para conservarla"}
                className="rounded-none"
              />
            </div>

            <div className="space-y-2">
              <Label>Nivel de acceso</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {([
                  ["admin", "Administrador", "Puede modificar todo, incluida la configuración del sistema."],
                  ["editor", "Editor", "Puede administrar operaciones y contenido, pero no el sistema."],
                ] as const).map(([role, title, detail]) => {
                  const selected = form.role === role;
                  return (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setForm((current) => ({ ...current, role }))}
                      aria-pressed={selected}
                      className={`border p-3 text-left transition-colors ${selected ? "border-primary bg-primary/10" : "border-border hover:border-primary/60"}`}
                    >
                      <span className="flex items-center justify-between gap-2 text-xs font-bold">
                        {title}
                        {selected ? <Check className="h-4 w-4 text-primary" /> : <span className="h-4 w-4 rounded-full border border-muted-foreground/40" />}
                      </span>
                      <span className="mt-2 block text-[11px] leading-4 text-muted-foreground">{detail}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {editingId !== null && (
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, isActive: !current.isActive }))}
                aria-pressed={form.isActive}
                className={`flex w-full items-center justify-between border px-3 py-3 text-left text-xs ${form.isActive ? "border-green-700/40 bg-green-500/5" : "border-destructive/40 bg-destructive/5"}`}
              >
                <span>
                  <span className="block font-semibold">Cuenta activa</span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">{form.isActive ? "Puede iniciar sesión." : "No puede iniciar sesión."}</span>
                </span>
                {form.isActive ? <Check className="h-4 w-4 text-green-600" /> : <X className="h-4 w-4 text-destructive" />}
              </button>
            )}

            <div className="flex gap-2">
              {editingId !== null && (
                <Button type="button" variant="outline" onClick={startCreate} className="h-11 flex-1 rounded-none">
                  Cancelar
                </Button>
              )}
              <Button type="submit" disabled={saving} className="h-11 flex-1 rounded-none uppercase tracking-[0.12em]">
                {saving ? "Guardando..." : editingId === null ? "Crear cuenta" : "Guardar cambios"}
              </Button>
            </div>
          </form>
        </section>

        <section className="border border-border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center bg-secondary text-primary">
              <UsersRound className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Equipo</p>
              <h2 className="mt-1 text-lg font-bold">Cuentas existentes</h2>
            </div>
          </div>

          {loading ? (
            <div className="mt-6 h-32 animate-pulse bg-secondary" />
          ) : users.length === 0 ? (
            <div className="mt-6 border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">No hay cuentas creadas todavía.</div>
          ) : (
            <div className="mt-6 space-y-3">
              {users.map((user) => (
                <div key={user.id} className={`border p-4 ${user.isActive ? "border-border" : "border-destructive/40 bg-destructive/5"}`}>
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{user.name}</p>
                      <p className="mt-1 truncate text-xs text-muted-foreground">{user.email}</p>
                      <p className="mt-2 text-[11px] text-muted-foreground">Último acceso: {formatDate(user.lastLoginAt)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <ShieldCheck className={`h-4 w-4 ${user.role === "admin" ? "text-primary" : "text-muted-foreground"}`} />
                      <Badge variant={user.role === "admin" ? "default" : "secondary"}>
                        {user.role === "admin" ? "Administrador" : "Editor"}
                      </Badge>
                      {!user.isActive && <Badge variant="destructive">Inactivo</Badge>}
                    </div>
                  </div>
                  <div className="mt-4 border-t border-border pt-3">
                    <Button type="button" variant="outline" size="sm" onClick={() => startEdit(user)} className="rounded-none">
                      <Edit3 className="mr-2 h-3.5 w-3.5" /> Editar cuenta
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="border border-border bg-card px-4 py-3 text-xs leading-5 text-muted-foreground">
        Las contraseñas se guardan cifradas. La cuenta maestra de emergencia permanece separada de estas cuentas.
      </div>

      {notice && <div className="border border-green-700/40 bg-green-500/5 px-4 py-3 text-sm text-green-700 dark:text-green-300" role="status">{notice}</div>}
      {error && <div className="border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">{error}</div>}
    </div>
  );
}