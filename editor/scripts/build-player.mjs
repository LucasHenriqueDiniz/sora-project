// Builds the engine for the browser and puts it in public/player, where the editor's Play button opens it.
import { execSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pack } from "../../core/pack.ts";

const editor = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const engine = path.resolve(editor, "../engine");
const output = path.join(editor, "public", "player");

if (!existsSync(path.join(engine, "node_modules"))) {
  console.error("The engine has no packages yet. Run npm install inside engine/ first.");
  process.exit(1);
}

// With no story inside: the editor plays the open one, and puts it in the games it exports.
pack(null, path.join(engine, "story"));
execSync("node scripts/build-body.mjs", { cwd: engine, stdio: "inherit" });
execSync(`npx expo export --platform web --max-workers 4 --output-dir "${output}"`, {
  cwd: engine,
  stdio: "inherit",
  // Everything it needs is here. Asking the network about versions can hang it.
  env: { ...process.env, SORA_BASE_URL: "/player", EXPO_OFFLINE: "1", EXPO_NO_TELEMETRY: "1" },
});
writeFileSync(path.join(output, "player.json"), JSON.stringify({ builtAt: new Date().toISOString() }));
