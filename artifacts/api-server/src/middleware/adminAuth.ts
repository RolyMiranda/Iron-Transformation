import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { adminUsersTable, db } from "@workspace/db";

const COOKIE_NAME = "admin_session";

/**
 * Server-enforced admin authentication middleware.
 * Checks for a signed session cookie set by POST /api/admin/login.
 * The legacy master-password session remains valid for emergency access.
 * Returns 401 if the cookie is absent or the signature is invalid.
 */
export function adminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.signedCookies?.[COOKIE_NAME];
  if (token === "legacy:master") {
    next();
    return;
  }
  if (typeof token !== "string" || !token.startsWith("admin:")) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  const adminId = Number(token.slice("admin:".length));
  if (!Number.isInteger(adminId) || adminId <= 0) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  void db.select({ id: adminUsersTable.id, isActive: adminUsersTable.isActive })
    .from(adminUsersTable)
    .where(eq(adminUsersTable.id, adminId))
    .limit(1)
    .then(([admin]) => {
      if (!admin?.isActive) {
        res.status(401).json({ error: "Authentication required" });
        return;
      }
      next();
    })
    .catch(() => res.status(401).json({ error: "Authentication required" }));
}
