// Makes an Android app of a story on this computer, with no account anywhere: npm run apk [-- story-folder] [-- --arm32]
import { execSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gameName } from "../../core/export.ts";
import { pack } from "../../core/pack.ts";

const engine = path.resolve(import.meta.dirname, "..");
const root = path.resolve(engine, "..");
const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT;
if (!sdk || !existsSync(sdk)) {
  console.error("Set ANDROID_HOME to the folder of the Android SDK first.");
  process.exit(1);
}
const args = process.argv.slice(2);
const story = args.find((arg) => !arg.startsWith("--")) ?? "a-day-with-rin";
const folder = [path.resolve(story), path.join(root, "stories", story)].find((one) => existsSync(path.join(one, "story.json")));
if (!folder) {
  console.error(`There is no story.json in ${story}.`);
  process.exit(1);
}

console.log(pack(folder, path.join(engine, "story"), true));
execSync("npx expo prebuild --platform android --clean --no-install", { cwd: engine, stdio: "inherit", env: { ...process.env, CI: "1" } });

// Any recent NDK does. Using the one that is there saves a download of more than 1 GB.
const android = path.join(engine, "android");
const settings = path.join(android, "build.gradle");
const text = readFileSync(settings, "utf8");
const asked = /ndkVersion = "([^"]+)"/.exec(text)?.[1];
const there = existsSync(path.join(sdk, "ndk")) ? readdirSync(path.join(sdk, "ndk")).sort() : [];
if (asked && there.length && !there.includes(asked)) writeFileSync(settings, text.replace(asked, there.at(-1)));

// Pictures that move need 3 MB more of code, so it only goes in when there is one.
if (readdirSync(path.join(engine, "story"), { recursive: true }).some((file) => file.endsWith(".webp") && moves(path.join(engine, "story", file)))) {
  const properties = path.join(android, "gradle.properties");
  writeFileSync(properties, readFileSync(properties, "utf8").replace("expo.webp.animated=false", "expo.webp.animated=true"));
}

// --arm32 is for old phones, and takes half the time. Without it the app runs on every phone.
const kinds = args.includes("--arm32") ? "armeabi-v7a" : "armeabi-v7a,arm64-v8a";
const gradle = path.join(android, process.platform === "win32" ? "gradlew.bat" : "gradlew");
const built = spawnSync(`"${gradle}" assembleRelease --no-daemon --max-workers=4 -PreactNativeArchitectures=${kinds}`, { cwd: android, stdio: "inherit", shell: true });
if (built.status) process.exit(built.status);

/** A webp says at its start whether it has more than one picture. */
function moves(file) {
  const bytes = readFileSync(file);
  return bytes.toString("latin1", 12, 16) === "VP8X" && (bytes[20] & 2) > 0;
}

const { title } = JSON.parse(readFileSync(path.join(engine, "story", "story.json"), "utf8")).story;
const output = path.join(root, "out", gameName(title).replace(/\.html$/, ".apk"));
mkdirSync(path.dirname(output), { recursive: true });
copyFileSync(path.join(android, "app/build/outputs/apk/release/app-release.apk"), output);
console.log(output);
