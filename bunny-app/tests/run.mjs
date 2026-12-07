// Bundles the TypeScript tests with esbuild (already installed with Vite) and runs them in Node.
import { build } from "esbuild";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
// Inside the project so bundled-out packages (react, @google/genai) resolve from node_modules
const dir = join(root, "node_modules", ".cache", "bunny-tests");
mkdirSync(dir, { recursive: true });
const out = join(dir, `logic-${process.pid}.test.mjs`);
try {
  await build({
    entryPoints: [join(root, "tests", "logic.test.ts")],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: out,
    logLevel: "error",
    packages: "external",
  });
  await import(pathToFileURL(out).href);
} finally {
  rmSync(out, { force: true });
}
