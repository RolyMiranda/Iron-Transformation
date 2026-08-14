import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const buildScript = fileURLToPath(new URL("./build.mjs", import.meta.url));
const buildProcess = spawn(process.execPath, [buildScript], {
  stdio: "inherit",
  env: process.env,
});

const exitCode = await new Promise((resolve, reject) => {
  buildProcess.once("error", reject);
  buildProcess.once("exit", (code, signal) => {
    if (signal) {
      reject(new Error(`API build terminated by ${signal}`));
      return;
    }
    resolve(code ?? 1);
  });
});

if (exitCode !== 0) {
  process.exit(exitCode);
}

await import("./dist/index.mjs");