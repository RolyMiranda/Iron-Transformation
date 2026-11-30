import assert from "node:assert/strict";
import test from "node:test";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { ADMIN_UPLOADS_PER_HOUR, createAdminUploadLimiter } from "./adminUploadPolicy.ts";

async function withLimiter(limit: number, run: (url: string) => Promise<void>) {
  const app = express();
  // Isolate rate accounting from the real database-backed authentication.
  // Production mounts the same limiter after adminAuth on request-url only.
  app.use((req, res, next) => {
    const account = req.headers["x-test-account"];
    if (typeof account !== "string") { res.sendStatus(401); return; }
    req.signedCookies = { admin_session: `admin:${account}` };
    next();
  });
  const limiter = createAdminUploadLimiter(limit);
  app.post("/request-url", limiter, (_req, res) => res.sendStatus(200));
  app.post("/confirm", (_req, res) => res.sendStatus(200));
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await run(`http://127.0.0.1:${(server.address() as AddressInfo).port}`);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("the full 147-image ZIP fits and confirmations do not spend another upload", async () => {
  assert.ok(ADMIN_UPLOADS_PER_HOUR >= 100 * 20);
  await withLimiter(147, async (url) => {
    for (let index = 0; index < 147; index++) {
      for (const path of ["/request-url", "/confirm"]) {
        const response = await fetch(`${url}${path}`, { method: "POST", headers: { "x-test-account": "1" } });
        assert.equal(response.status, 200, `image ${index + 1} ${path}`);
        await response.text();
      }
    }
    const excess = await fetch(`${url}/request-url`, { method: "POST", headers: { "x-test-account": "1" } });
    assert.equal(excess.status, 429);
    assert.ok(Number(excess.headers.get("retry-after")) > 0);
    await excess.text();
  });
});

test("unauthorized requests do not spend quota and administrators sharing an IP have separate quotas", async () => {
  await withLimiter(1, async (url) => {
    const request = async (account?: string, forwarded = "198.51.100.1") => {
      const response = await fetch(`${url}/request-url`, {
        method: "POST",
        headers: { ...(account ? { "x-test-account": account } : {}), "x-forwarded-for": forwarded },
      });
      await response.text();
      return response.status;
    };
    assert.equal(await request(), 401);
    assert.equal(await request("1"), 200);
    assert.equal(await request("1", "203.0.113.5"), 429);
    assert.equal(await request("2"), 200);
  });
});
