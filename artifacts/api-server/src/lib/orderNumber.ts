import { randomUUID } from "node:crypto";

export function createOrderNumber(): string {
  const year = new Date().getUTCFullYear();
  return `ORD-${year}-${randomUUID().slice(0, 8).toUpperCase()}`;
}