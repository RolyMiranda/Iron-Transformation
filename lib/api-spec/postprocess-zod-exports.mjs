import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageDirectory = path.dirname(fileURLToPath(import.meta.url));
const zodBarrelPath = path.resolve(packageDirectory, "../api-zod/src/index.ts");
const zodBarrel = [
  'export * from "./generated/api";',
  'export type { CatalogCrossReference } from "./generated/types";',
  "",
].join("\n");

await writeFile(zodBarrelPath, zodBarrel, "utf8");