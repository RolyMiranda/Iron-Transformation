import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { adminUsersTable, db } from "@workspace/db";

const COOKIE_NAME = "admin_session";

export type AdminRole = "admin" | "editor" | "installer";

export type AdminSession =
  | { kind: "master"; account: "master" }
  | {
      kind: "admin";
      account: {
        id: number;
        name: string;
        email: string;
        role: AdminRole;
        isActive: boolean;
      };
    };

export async function getAdminSession(req: Request): Promise<AdminSession | null> {
  const token = req.signedCookies?.[COOKIE_NAME];
  if (token === "legacy:master") {
    return { kind: "master", account: "master" };
  }
  if (typeof token !== "string" || !token.startsWith("admin:")) return null;

  const adminId = Number(token.slice("admin:".length));
  if (!Number.isInteger(adminId) || adminId <= 0) return null;

  try {
    const [admin] = await db.select({
      id: adminUsersTable.id,
      name: adminUsersTable.name,
      email: adminUsersTable.email,
      role: adminUsersTable.role,
      isActive: adminUsersTable.isActive,
    })
      .from(adminUsersTable)
      .where(eq(adminUsersTable.id, adminId))
      .limit(1);
    if (!admin?.isActive) return null;
    return {
      kind: "admin",
      account: {
        ...admin,
        role: admin.role === "editor" || admin.role === "installer" ? admin.role : "admin",
      },
    };
  } catch {
    return null;
  }
}

export async function isAdminRequest(req: Request): Promise<boolean> {
  return Boolean(await getAdminSession(req));
}

export async function isMasterAdminRequest(req: Request): Promise<boolean> {
  const session = await getAdminSession(req);
  return session?.kind === "master";
}

export async function isFullAdminRequest(req: Request): Promise<boolean> {
  const session = await getAdminSession(req);
  return session?.kind === "master" || (session?.kind === "admin" && session.account.role === "admin");
}

/**
 * Server-enforced admin authentication middleware.
 * Checks for a signed session cookie set by POST /api/admin/login.
 * The legacy master-password session remains valid for emergency access.
 * Returns 401 if the cookie is absent or the signature is invalid.
 */
export function adminAuth(req: Request, res: Response, next: NextFunction): void {
  void getAdminSession(req).then((session) => {
    if (!session || (session.kind === "admin" && session.account.role === "installer")) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    next();
  });
}

export function installerModuleAuth(req: Request, res: Response, next: NextFunction): void {
  void isAdminRequest(req).then((authorized) => {
    if (!authorized) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    next();
  });
}

export function masterAdminAuth(req: Request, res: Response, next: NextFunction): void {
  void isMasterAdminRequest(req).then((isMasterAdmin) => {
    if (!isMasterAdmin) {
      res.status(403).json({ error: "Super admin access required" });
      return;
    }
    next();
  });
}

/**
 * Server-enforced authorization for administrators who can change system
 * settings. The legacy master-password session and database accounts with
 * role "admin" are both full administrators; editors are intentionally denied.
 */
export function fullAdminAuth(req: Request, res: Response, next: NextFunction): void {
  void isFullAdminRequest(req).then((isFullAdmin) => {
    if (!isFullAdmin) {
      res.status(403).json({ error: "Full administrator access required" });
      return;
    }
    next();
  });
}
