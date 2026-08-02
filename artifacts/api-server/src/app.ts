import cookieParser from "cookie-parser";
import express, { type Express } from "express";
import cors, { type CorsOptions } from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { redirectMiddleware } from "./middleware/redirectMiddleware";

// ── CORS origin allowlist ──────────────────────────────────────────────────
//
// The web front-end and this API share the same hostname in path-based
// deployments (web @ "/" + api @ "/api"), so normal page→API traffic is
// same-origin and needs no CORS header.  We still configure an explicit
// allowlist to prevent credentials from being sent to arbitrary origins.
//
// Configuration (all optional, comma-separated):
//   ALLOWED_ORIGINS   — canonical list for any hosting provider
//                       e.g. "https://irontransformation.com,https://www.irontransformation.com"
//
// Replit-specific fallbacks (auto-injected by Replit, ignored on other hosts):
//   REPLIT_DEV_DOMAIN — preview domain in Replit workspace
//   REPLIT_DOMAINS    — production domain(s) after Replit deployment

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>();

  // Development: allow localhost variants (preview proxies, curl, etc.)
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost");
    origins.add("http://127.0.0.1");
  }

  // Primary — works on any hosting provider
  const allowedOrigins = process.env.ALLOWED_ORIGINS;
  if (allowedOrigins) {
    for (const o of allowedOrigins.split(",")) {
      const trimmed = o.trim();
      if (trimmed) origins.add(trimmed);
    }
  }

  // Replit-specific fallbacks (no-ops on other hosts)
  const devDomain = process.env.REPLIT_DEV_DOMAIN;
  if (devDomain) origins.add(`https://${devDomain}`);

  const replitDomains = process.env.REPLIT_DOMAINS;
  if (replitDomains) {
    for (const d of replitDomains.split(",")) {
      const trimmed = d.trim();
      if (trimmed) origins.add(`https://${trimmed}`);
    }
  }

  return origins;
}

const allowedOrigins = buildAllowedOrigins();

const corsOptions: CorsOptions = {
  origin(requestOrigin, callback) {
    // Requests without an Origin header (same-origin, curl, server-to-server)
    // are always permitted.
    if (!requestOrigin) return callback(null, true);
    if (allowedOrigins.has(requestOrigin)) return callback(null, true);
    // Reject cross-origin requests that are not on the allowlist.
    callback(new Error(`CORS: origin '${requestOrigin}' is not allowed`));
  },
  credentials: true,
};

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(process.env.SESSION_SECRET));

// 301 redirects — must be before the API router so they fire on any path
app.use(redirectMiddleware);
app.use("/api", router);

export default app;
