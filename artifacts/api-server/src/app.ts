import cookieParser from "cookie-parser";
import express, { type Express } from "express";
import cors, { type CorsOptions } from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { publicPortfolioRouter } from "./routes/portfolio";
import { publicSeoRouter } from "./routes/seo";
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
app.disable("etag");

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Content-Security-Policy", "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
});

// Dynamic HTML/API responses must always reflect the latest admin/content
// changes. Fingerprinted static assets remain cacheable by the static host.
app.use((req, res, next) => {
  if (req.path === "/" || !req.path.includes(".")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  }
  next();
});

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0]?.replace(/(\/wholesale\/orders\/)[^/]+/, "$1[private]"),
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
app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (error instanceof Error && error.message.startsWith("CORS: origin")) {
    res.status(403).json({ error: "Origin is not allowed" });
    return;
  }
  next(error);
});

// Ornament image analysis accepts an inline image. Parse only this endpoint
// with a larger limit; keep the normal API body limit everywhere else.
app.use("/api/ornament-technical-sheets/analyze-image", express.json({ limit: "12mb" }));
// Showroom product-image classification accepts one compressed inline image.
app.use("/api/admin/showroom/analyze-product-image", express.json({ limit: "12mb" }));
app.use("/api/admin/showroom/analyze-portfolio-work", express.json({ limit: "12mb" }));
// Gate design analysis accepts a small batch of compressed inline images from the admin panel.
app.use("/api/admin/gate-catalog", express.json({ limit: "24mb" }));
// Fence/door catalog analysis uses the same bounded batch of compressed inline images.
// Register it before the normal JSON parser so base64 image payloads reach the analysis route.
app.use("/api/admin/catalog-ai", express.json({ limit: "24mb" }));
// Direct worker identity documents use the same bounded inline-image flow.
// This must be registered before the normal JSON parser, otherwise Express
// rejects the base64 payload at its default limit before the OCR route runs.
app.use("/api/hiring/direct-workers/analyze-document", express.json({ limit: "12mb" }));
// Portable admin backups can contain SEO history, catalog content, and
// communication records. Keep the larger parser scoped to the import route;
// all other JSON endpoints retain the normal body limit.
app.use("/api/admin/data-backup/import", express.json({ limit: "2mb" }));
// Replay chunks are bounded by the route handler but can contain a batch of
// rrweb events larger than the default 100 KB parser limit. Keep this parser
// scoped to public replay ingestion; no event payload is logged.
app.use("/api/analytics/replay/chunks", express.json({ limit: "256kb" }));
// End-of-call reports include transcript text, so accept a bounded larger
// payload for Vapi without increasing limits for unrelated JSON endpoints.
app.use("/api/voice/vapi/webhook", express.json({ limit: "2mb" }));
app.use(express.json({
  verify: (req, _res, buffer) => {
    (req as typeof req & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
  },
}));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser(process.env.SESSION_SECRET));

// Keep the artifact base-path probe completely dependency-free. This must be
// registered before redirectMiddleware because that middleware performs a
// database lookup for non-API paths and `/api` is the mounted service root.
app.get("/api", (_req, res) => {
  res.status(200).json({ status: "ok" });
});

// Public portfolio data uses a non-API path so JSON feeds are not mistaken for
// indexable page URLs. Keep the /api routes for generated clients/admin
// compatibility, but mark this public data surface as non-indexable.
app.use("/data", (req, res, next) => {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  next();
}, publicPortfolioRouter);
app.use(publicSeoRouter);

// 301 redirects — must be before the API router so they fire on any path
app.use(redirectMiddleware);

app.use("/api", router);

app.use((error: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const path = req.originalUrl.split("?")[0];
  if (path !== "/api" && !path.startsWith("/api/")) {
    next(error);
    return;
  }

  const statusValue = error && typeof error === "object" && "status" in error
    ? Number((error as { status?: unknown }).status)
    : 500;
  const status = Number.isInteger(statusValue) && statusValue >= 400 && statusValue <= 599 ? statusValue : 500;
  req.log.error({ err: error, status }, "Unhandled API request error");
  res.status(status).json({
    error: status >= 500 ? "Internal server error" : error instanceof Error ? error.message : "Invalid request",
  });
});

export default app;
