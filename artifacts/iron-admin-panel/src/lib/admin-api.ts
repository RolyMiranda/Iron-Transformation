export type AdminRole = "admin" | "editor" | "installer";

export type AdminAccount =
  | "master"
  | {
      id: number;
      name: string;
      email: string;
      role: AdminRole;
      isActive: boolean;
    };

export type AdminSession = {
  authenticated: true;
  account: AdminAccount;
};

function apiBaseUrl(): string {
  return new URL("/api/", window.location.origin).toString().replace(/\/$/, "");
}

export function adminApiUrl(path: string): string {
  return `${apiBaseUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const response = await fetch(adminApiUrl("/admin/me"), {
    credentials: "include",
    cache: "no-store",
  });

  if (response.status === 401) return null;
  if (!response.ok) throw new Error("No se pudo comprobar la sesión administrativa.");

  const session = (await response.json()) as Partial<AdminSession>;
  return session.authenticated === true ? (session as AdminSession) : null;
}

export async function loginAdmin(email: string, password: string): Promise<void> {
  const response = await fetch(adminApiUrl("/admin/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({
      email: email.trim() || undefined,
      password,
    }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error ?? "No se pudo iniciar sesión.");
  }
}

export async function logoutAdmin(): Promise<void> {
  const response = await fetch(adminApiUrl("/admin/logout"), {
    method: "POST",
    credentials: "include",
  });

  if (!response.ok) throw new Error("No se pudo cerrar la sesión.");
}