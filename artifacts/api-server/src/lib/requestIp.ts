import { isIP } from "node:net";
import { ipKeyGenerator } from "express-rate-limit";
import type { Request } from "express";

/**
 * Use the transport address, never forwarded headers, and collapse rotating
 * IPv6 addresses to the rate-limit package's standard subnet key.
 */
export function requestSocketIpKey(req: Request): string {
  const address = req.socket.remoteAddress;
  return address && isIP(address) ? ipKeyGenerator(address) : "unknown";
}