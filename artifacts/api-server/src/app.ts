import cookieParser from "cookie-parser";
import express, { type Express } from "express";
import cors, { type CorsOptions } from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

// ── Derive allowed origins from Replit environment ─────────────────────────
//
// In this project both the web artifact and the API are path-routed under the
// SAME hostname (artifact.toml: web @ "/" and api-server @ "/api").  They are
// therefore same-origin from the browser's perspective, so CORS headers are
// not required for normal page → API traffic.  We still configure an explicit
// allowlist so that CORS credentials cannot be granted to arbitrary third-party
// origins.
//
// REPLIT_DEV_DOMAIN  — set automatically by the platform in development.
// REPLIT_DOMAINS     — comma-separated production domain(s), also set by the
//                      platform when a deployment exists.

function buildAllowedOrigins(): Set<string> {
  const origins = new Set<string>();

  // The Replit preview proxy can present the browser origin as localhost
  // rather than the configured Replit dev domain. Keep these local-only.
  if (process.env.NODE_ENV !== "production") {
    origins.add("http://localhost");
    origins.add("http://127.0.0.1");
  }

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

app.use("/api", router);

export default app;
