import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(rootDir, "dist", "public");
const port = Number(process.env.PORT || "21321");
const basePath = process.env.BASE_PATH || "/";
const apiOrigin = process.env.API_ORIGIN || "http://127.0.0.1:8080";

const CONTENT_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function stripBasePath(pathname) {
  const base = basePath.replace(/\/+$/, "");
  return base && base !== "/" && pathname.startsWith(base)
    ? pathname.slice(base.length) || "/"
    : pathname;
}

function appendQuery(target, search) {
  return target.includes("?") || !search ? target : `${target}${search}`;
}

async function resolveRedirect(pathname) {
  const url = `${apiOrigin}/api/redirects/resolve?path=${encodeURIComponent(pathname)}`;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(750) });
    if (!response.ok) return null;
    const payload = await response.json();
    return typeof payload.toPath === "string" ? payload.toPath : null;
  } catch {
    return null;
  }
}

async function fileExists(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile() ? filePath : null;
  } catch {
    return null;
  }
}

async function resolveStaticFile(pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decodedPath.includes("\0") || decodedPath.split("/").includes("..")) {
    return null;
  }

  const relativePath = decodedPath.replace(/^\/+/, "");
  const directPath = path.join(publicDir, relativePath);
  const candidates = decodedPath.endsWith("/")
    ? [path.join(directPath, "index.html")]
    : [
        directPath,
        path.join(directPath, "index.html"),
      ];

  for (const candidate of candidates) {
    const resolved = await fileExists(candidate);
    if (resolved) return resolved;
  }

  // Match the existing static catch-all behavior for client-side routes.
  if (!path.extname(decodedPath)) {
    return fileExists(path.join(publicDir, "index.html"));
  }
  return null;
}

const server = createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD" });
    res.end();
    return;
  }

  const requestUrl = new URL(req.url || "/", "http://iron-transformation.local");
  const pathname = stripBasePath(requestUrl.pathname);

  if (pathname.startsWith("/api/") || pathname === "/api") {
    res.writeHead(404);
    res.end();
    return;
  }

  const target = await resolveRedirect(pathname);
  if (target && target !== pathname) {
    res.writeHead(301, {
      Location: appendQuery(target, requestUrl.search),
      "Cache-Control": "public, max-age=3600",
    });
    res.end();
    return;
  }

  const filePath = await resolveStaticFile(pathname);
  if (!filePath) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not found");
    return;
  }

  const body = await readFile(filePath);
  const extension = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    "Content-Type": CONTENT_TYPES[extension] || "application/octet-stream",
    "Content-Length": body.byteLength,
    "Cache-Control": extension === ".html" ? "no-cache" : "public, max-age=31536000, immutable",
  });
  if (req.method === "HEAD") {
    res.end();
  } else {
    res.end(body);
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(`Iron Transformation web server listening on ${port}`);
});