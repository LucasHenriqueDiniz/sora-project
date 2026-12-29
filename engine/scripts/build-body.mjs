// Puts the 3D part of the engine in one file of its own. A game with nobody in 3D never loads it.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const engine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

await build({
  entryPoints: [path.join(engine, "body", "body.ts")],
  outfile: path.join(engine, "public", "body.js"),
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  legalComments: "none",
  // The licenses of three.js and three-vrm ask for their notice to go along.
  banner: { js: "/* three.js (c) 2010-2026 three.js authors, @pixiv/three-vrm (c) 2019-2026 pixiv Inc. Both under the MIT License. */" },
  logLevel: "warning",
});
