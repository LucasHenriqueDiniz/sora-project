import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { Readable, Writable } from "node:stream";

/**
 * Opens pages out of sight, in the Chrome or Edge that is already on the computer, to take
 * pictures of them. Only the command line uses this.
 */

export interface Area {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Page {
  /** Runs code in the page and gives back what it gives. */
  run: <T>(code: string) => Promise<T>;
  /** Waits until the code gives something true. */
  until: (code: string, what: string, seconds?: number) => Promise<void>;
  /** A PNG of what is in sight, or of a part of the page, even the part further down. */
  picture: (area?: Area) => Promise<Uint8Array>;
}

export interface Size {
  width: number;
  height: number;
  /** Dots of the screen for each dot of the page, as on a phone. */
  scale?: number;
}

const PROFILE = "sora-browser-";
const FLAGS = [
  "--headless=new",
  "--hide-scrollbars",
  "--mute-audio",
  "--no-first-run",
  "--allow-file-access-from-files",
  "--remote-debugging-pipe",
  // A game lives in a frame of its own, and in a process of its own it would not know the size of the phone.
  "--disable-features=IsolateSandboxedIframes",
];

export async function withBrowser(use: (open: (address: string, size: Size) => Promise<Page>) => Promise<void>): Promise<void> {
  const browser = findBrowser();
  sweep();
  const profile = path.join(os.tmpdir(), `${PROFILE}${process.pid}`);
  // It listens on a pipe instead of a port, so nothing else on the computer can reach it.
  const child = spawn(browser, [...FLAGS, `--user-data-dir=${profile}`], {
    stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"],
  });
  const gone = new Promise<void>((resolve) => child.once("close", () => resolve()));
  const kill = () => void child.kill();
  process.once("exit", kill);
  try {
    const send = talk(child.stdio[3] as Writable, child.stdio[4] as Readable, gone);
    await use((address, size) => openPage(send, address, size));
    await Promise.race([send("Browser.close").catch(() => {}), pause(1500)]);
  } finally {
    await Promise.race([gone, pause(3000)]);
    kill();
    await gone;
    process.off("exit", kill);
    await remove(profile);
  }
}

type Send = (method: string, params?: object, sessionId?: string) => Promise<Record<string, unknown>>;

/** One question at a time goes in, and the answers come back in any order. */
function talk(input: Writable, output: Readable, gone: Promise<void>): Send {
  const waiting = new Map<number, { resolve: (result: Record<string, unknown>) => void; reject: (error: Error) => void }>();
  let last = 0;
  let rest = "";
  output.setEncoding("utf8");
  output.on("data", (text: string) => {
    const parts = (rest + text).split("\0");
    rest = parts.pop()!;
    for (const part of parts) {
      const { id, result, error } = JSON.parse(part) as { id?: number; result?: Record<string, unknown>; error?: { message: string } };
      const asked = waiting.get(id ?? 0);
      if (!asked) continue;
      waiting.delete(id!);
      if (error) asked.reject(new Error(error.message));
      else asked.resolve(result ?? {});
    }
  });
  input.on("error", () => {});
  void gone.then(() => waiting.forEach(({ reject }) => reject(new Error("The browser closed too early."))));
  return (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      waiting.set(++last, { resolve, reject });
      input.write(`${JSON.stringify({ id: last, method, params, sessionId })}\0`);
    });
}

async function openPage(send: Send, address: string, { width, height, scale = 1 }: Size): Promise<Page> {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = (await send("Target.attachToTarget", { targetId, flatten: true })) as { sessionId: string };
  const ask: Send = (method, params) => send(method, params, sessionId);
  await ask("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });

  const run = async <T>(code: string): Promise<T> => {
    const { result, exceptionDetails } = (await ask("Runtime.evaluate", { expression: code, awaitPromise: true, returnByValue: true })) as {
      result: { value: T };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    };
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const until: Page["until"] = async (code, what, seconds = 30) => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await pause(60)) if (await run(code).catch(() => false)) return;
    throw new Error(`${what} took too long.`);
  };
  await ask("Page.enable");
  const { errorText } = await ask("Page.navigate", { url: address });
  if (errorText) throw new Error(`The page did not open: ${errorText}`);
  await until(`location.href !== "about:blank" && document.readyState === "complete"`, "The page");
  return {
    run,
    until,
    picture: async (area) => {
      const { data } = await ask("Page.captureScreenshot", { format: "png", ...(area && { clip: { ...area, scale: 1 }, captureBeyondViewport: true }) });
      return Buffer.from(data as string, "base64");
    },
  };
}

function findBrowser(): string {
  const programs = [process.env["ProgramFiles(x86)"], process.env.ProgramFiles, process.env.LOCALAPPDATA].filter(Boolean) as string[];
  const browser = [
    process.env.SORA_BROWSER,
    ...programs.flatMap((folder) => [path.join(folder, "Microsoft/Edge/Application/msedge.exe"), path.join(folder, "Google/Chrome/Application/chrome.exe")]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/microsoft-edge",
  ].find((file) => file && fs.existsSync(file));
  if (!browser) throw new Error("There is no Chrome or Edge here. Set SORA_BROWSER to the file of one.");
  return browser;
}

/** Windows keeps the files open for a moment after the browser leaves. */
async function remove(folder: string) {
  for (let tries = 0; tries < 20; tries++) {
    try {
      return fs.rmSync(folder, { recursive: true, force: true });
    } catch {
      await pause(250);
    }
  }
}

/** Takes away what a run that was cut short left behind. */
function sweep() {
  for (const name of fs.readdirSync(os.tmpdir())) {
    if (!name.startsWith(PROFILE)) continue;
    try {
      process.kill(Number(name.slice(PROFILE.length)), 0);
    } catch {
      fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

const pause = (time: number) => new Promise<void>((resolve) => setTimeout(resolve, time));
