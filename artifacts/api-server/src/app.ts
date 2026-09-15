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

// Stripe signs webhook payloads, so this route must receive the raw body
// before express.json() is registered.
app.post("/api/stripe/webhook", express.raw({ type: "application/json" }), async (req, res) => {
  const signature = req.headers["stripe-signature"];
  try {
    if (!signature) {
      res.status(400).json({ error: "Missing stripe-signature" });
      return;
    }
    const { WebhookHandlers } = await import("./lib/webhookHandlers");
    await WebhookHandlers.processWebhook(
      req.body as Buffer,
      Array.isArray(signature) ? signature[0] : signature,
    );
    res.status(200).json({ received: true });
  } catch (error) {
    logger.error({ err: error }, "Stripe webhook processing failed");
    res.status(400).json({ error: "Webhook processing failed" });
  }
});

// Ornament image analysis accepts an inline image. Parse only this endpoint
// with a larger limit; keep the normal API body limit everywhere else.
app.use("/api/ornament-technical-sheets/analyze-image", express.json({ limit: "12mb" }));
// Direct worker identity documents use the same bounded inline-image flow.
// This must be registered before the normal JSON parser, otherwise Express
// rejects the base64 payload at its default limit before the OCR route runs.
app.use("/api/hiring/direct-workers/analyze-document", express.json({ limit: "12mb" }));
app.use(express.json());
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

export default app;
