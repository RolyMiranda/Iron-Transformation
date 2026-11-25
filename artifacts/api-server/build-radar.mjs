import { build } from "esbuild";

await build({
  entryPoints: ["src/scripts/radarNightly.ts"],
  outfile: "dist/radar-nightly.mjs",
  bundle: true,
  platform: "node",
  format: "esm",
  external: ["pg-native", "groq-sdk", "@anthropic-ai/sdk", "@google/generative-ai", "openai", "pino", "pino-pretty"],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  sourcemap: true,
});
