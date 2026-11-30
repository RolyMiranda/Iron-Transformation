import { createHash } from "node:crypto";
import type { Request } from "express";
import rateLimit from "express-rate-limit";

// The showroom accepts 100 works with up to 20 images each. Reserve room for
// retries and other admin media without making authenticated uploads unlimited.
export const ADMIN_UPLOADS_PER_HOUR = 2400;

/** Mount only AFTER adminAuth: never derive an account from unsigned cookies or forwarded headers. */
export function createAdminUploadLimiter(limit = ADMIN_UPLOADS_PER_HOUR) {
  return rateLimit({
    windowMs: 60 * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    keyGenerator: (req: Request) => {
      const session = req.signedCookies?.admin_session;
      return typeof session === "string"
        ? createHash("sha256").update(session).digest("hex")
        : "missing-authenticated-session";
    },
    validate: { xForwardedForHeader: false },
    message: { error: "Se alcanzó el límite horario de fotos de administración. Conserva esta pestaña y vuelve a guardar cuando termine la espera." },
  });
}
