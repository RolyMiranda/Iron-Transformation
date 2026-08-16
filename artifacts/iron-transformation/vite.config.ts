import path from 'path';
import fs from 'fs/promises';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

import runtimeErrorOverlay from '@replit/vite-plugin-runtime-error-modal';
import { PRERENDER_ROUTES, renderSeoHtml } from './src/seo/seoShell';

const rawPort = process.env.PORT;

if (!rawPort) {
  throw new Error(
    'PORT environment variable is required but was not provided.',
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH;

if (!basePath) {
  throw new Error(
    'BASE_PATH environment variable is required but was not provided.',
  );
}

const STATIC_FRONTEND_PATHS = new Set([
  ...PRERENDER_ROUTES,
  "/admin",
  "/admin/products",
  "/admin/portfolio",
  "/admin/quotes",
  "/admin/orders",
  "/admin/customers",
  "/admin/analytics",
  "/admin/reviews",
  "/admin/seo",
  "/admin/social",
  "/admin/hero",
  "/admin/home-gallery",
  "/admin/connections",
  "/admin/redirects",
  "/admin/email-marketing",
  "/admin/completed-projects",
  "/admin/maintenance",
  "/admin/login",
  "/login",
  "/register",
  "/shop",
  "/catalog",
  "/quote",
  "/cart",
  "/checkout",
  "/account",
  "/privacy-policy",
  "/terms-and-conditions",
  "/shipping-delivery",
  "/returns-refunds",
  "/cookie-policy",
  "/accessibility",
]);

function isKnownFrontendPath(requestPath: string): boolean {
  const base = basePath.replace(/\/+$/, "");
  const rawPath = requestPath.split("?")[0].replace(/\/+$/, "") || "/";
  const pathname = base && base !== "/" && rawPath.startsWith(base)
    ? rawPath.slice(base.length) || "/"
    : rawPath;
  return (
    STATIC_FRONTEND_PATHS.has(pathname) ||
    /^\/(?:services|portfolio|catalog|review)\/[^/]+$/.test(pathname)
  );
}

function frontendNotFoundStatusPlugin() {
  const markUnknownHtmlRequests = (req: any, res: any, next: any) => {
    const acceptsHtml = String(req.headers?.accept ?? "").includes("text/html");
    const requestPath = req.url ?? "/";
    const isUnknownHtml = acceptsHtml && !requestPath.startsWith("/api/") && !isKnownFrontendPath(requestPath);
    if (isUnknownHtml) {
      const originalEnd = res.end;
      res.end = function (...args: any[]) {
        res.statusCode = 404;
        return originalEnd.apply(this, args);
      };
    }
    next();
  };

  return {
    name: "iron-transformation-frontend-404",
    configureServer(server: any) {
      server.middlewares.use(markUnknownHtmlRequests);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use(markUnknownHtmlRequests);
    },
  };
}

function legacyRedirectPlugin() {
  const apiOrigin = process.env.API_ORIGIN || "http://127.0.0.1:8080";

  const handleRedirects = async (req: any, res: any, next: any) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next();
      return;
    }

    const requestUrl = new URL(req.url || "/", "http://iron-transformation.local");
    if (requestUrl.pathname.startsWith("/api/")) {
      next();
      return;
    }

    const base = basePath.replace(/\/+$/, "");
    const pathname = base && base !== "/" && requestUrl.pathname.startsWith(base)
      ? requestUrl.pathname.slice(base.length) || "/"
      : requestUrl.pathname;

    try {
      const response = await fetch(
        `${apiOrigin}/api/redirects/resolve?path=${encodeURIComponent(pathname)}`,
        { signal: AbortSignal.timeout(750) },
      );
      if (!response.ok) {
        next();
        return;
      }

      const payload = await response.json() as { toPath?: string | null };
      const target = payload.toPath;
      if (!target || target === pathname) {
        next();
        return;
      }

      const location = target.includes("?") || !requestUrl.search
        ? target
        : `${target}${requestUrl.search}`;
      res.statusCode = 301;
      res.setHeader("Location", location);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.end();
    } catch {
      // The API may start after Vite. Never make the public site unavailable
      // merely because the redirect resolver is temporarily unreachable.
      next();
    }
  };

  return {
    name: "iron-transformation-legacy-redirects",
    configureServer(server: any) {
      server.middlewares.use(handleRedirects);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use(handleRedirects);
    },
  };
}

function seoHtmlPlugin() {
  let command: "build" | "serve" = "serve";
  let root = path.resolve(import.meta.dirname);
  let outDir = path.resolve(import.meta.dirname, "dist/public");

  return {
    name: "iron-transformation-seo-html",
    configResolved(config: { command: "build" | "serve"; root: string; build: { outDir: string } }) {
      command = config.command;
      root = config.root;
      outDir = config.build.outDir;
    },
    transformIndexHtml(html: string, ctx: { path?: string; originalUrl?: string }) {
      return renderSeoHtml(html, ctx.originalUrl || ctx.path || "/", basePath);
    },
    async closeBundle() {
      if (command !== "build") return;

      const builtIndex = await fs.readFile(path.resolve(outDir, "index.html"), "utf8");
      await Promise.all(
        PRERENDER_ROUTES.filter((route) => route !== "/").map(async (route) => {
          const routeName = route.replace(/^\/+/, "");
          const routeHtml = renderSeoHtml(builtIndex, route, basePath);
          const routeDir = path.resolve(outDir, routeName);
          await fs.mkdir(routeDir, { recursive: true });
          await Promise.all([
            fs.writeFile(path.join(routeDir, "index.html"), routeHtml, "utf8"),
            fs.writeFile(path.resolve(outDir, `${routeName}.html`), routeHtml, "utf8"),
          ]);
        }),
      );
    },
  };
}

export default defineConfig({
  base: basePath,
  plugins: [
    react(),
    tailwindcss(),
    legacyRedirectPlugin(),
    frontendNotFoundStatusPlugin(),
    seoHtmlPlugin(),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== 'production' &&
    process.env.REPL_ID !== undefined
      ? [
          await import('@replit/vite-plugin-cartographer').then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, '..'),
            }),
          ),
          await import('@replit/vite-plugin-dev-banner').then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      '@assets': path.resolve(
        import.meta.dirname,
        '..',
        '..',
        'attached_assets',
      ),
    },
    dedupe: ['react', 'react-dom'],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/public'),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'wouter'],
          'vendor-query': ['@tanstack/react-query'],
          'vendor-i18n': ['i18next', 'react-i18next'],
          'vendor-icons': ['lucide-react'],
        },
      },
    },
  },
  server: {
    port,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: '0.0.0.0',
    allowedHosts: true,
    headers: {
      'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
      Pragma: 'no-cache',
      Expires: '0',
    },
  },
});
