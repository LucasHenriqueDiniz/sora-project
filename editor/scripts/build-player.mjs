// Builds the engine for the browser and puts it in public/player, where the editor's Play button opens it.
import { execSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const editor = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const engine = path.resolve(editor, "../engine");
const output = path.join(editor, "public", "player");

if (!existsSync(path.join(engine, "node_modules"))) {
  console.error("The engine has no packages yet. Run npm install inside engine/ first.");
  process.exit(1);
}

// The engine packs a story before it builds. The editor then plays the open one instead.
execSync("node sora.ts pack", { cwd: path.dirname(engine), stdio: "inherit" });
execSync(`npx expo export --platform web --output-dir "${output}"`, {
  cwd: engine,
  stdio: "inherit",
  env: { ...process.env, SORA_BASE_URL: "/player" },
});
writeFileSync(path.join(output, "player.json"), JSON.stringify({ builtAt: new Date().toISOString() }));
