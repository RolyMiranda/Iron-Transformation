import type { Request, Response, NextFunction } from "express";

const COOKIE_NAME = "admin_session";
const COOKIE_VALUE = "ok";

/**
 * Server-enforced admin authentication middleware.
 * Checks for a signed session cookie set by POST /api/admin/login.
 * Returns 401 if the cookie is absent or the signature is invalid.
 */
export function adminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = req.signedCookies?.[COOKIE_NAME];
  if (token !== COOKIE_VALUE) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }
  next();
}
