import fs from "node:fs";
import type { IncomingMessage } from "node:http";
import path from "node:path";
import type { Connect, Plugin } from "vite";
import { isText, listFiles, readTexts, writeSafely } from "../core/disk.ts";
import { FILE_ID, FOLDERS } from "../core/project.ts";

/** Lets the editor in the browser read and write the stories in stories/. Only runs with `npm run dev`. */

const TYPES: Record<string, string> = {
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  m4a: "audio/mp4",
};

class Refusal extends Error {}

/** A script, story.json, or art and sound in its place. Nothing else gets written. */
export function canWrite(file: string): boolean {
  if (isText(file)) return file === "story.json" || FILE_ID.test(file.slice(7, -3)) || /^scenes\/[\w-]+\.vn$/.test(file);
  const [folder, ...names] = file.split("/");
  if (!Object.hasOwn(FOLDERS, folder) || names.length !== (folder === "people" ? 2 : 1)) return false;
  const [, id, kind] = /^(.+)\.(\w+)$/.exec(names[names.length - 1]) ?? [];
  return Boolean(id) && [...names.slice(0, -1), id].every((name) => FILE_ID.test(name)) && (FOLDERS[folder as keyof typeof FOLDERS].kinds as readonly string[]).includes(kind);
}

export function stories(root: string): Plugin {
  const stamps = (folder: string) => Object.fromEntries(listFiles(folder).map((file) => [file, Math.round(fs.statSync(path.join(folder, file)).mtimeMs)]));

  async function answer(request: IncomingMessage, send: (type: string, body: string | Buffer) => void) {
    const url = new URL(request.url ?? "/", "http://localhost");
    const [name, ...rest] = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    const json = (data: unknown) => send("application/json", JSON.stringify(data));
    if (request.method !== "GET" && request.headers["x-sora"] !== "1") throw new Refusal("Only the editor can change a story.");

    if (!name) {
      if (!fs.existsSync(root)) return json([]);
      return json(
        fs.readdirSync(root).flatMap((folder) => {
          try {
            return [{ path: folder, title: (JSON.parse(fs.readFileSync(path.join(root, folder, "story.json"), "utf8")) as { title: string }).title }];
          } catch {
            return fs.existsSync(path.join(root, folder, "story.json")) ? [{ path: folder, title: folder }] : [];
          }
        })
      );
    }
    if (!/^[\w][\w -]*$/.test(name)) throw new Refusal("Use letters, numbers, spaces and - in the name.");
    const folder = path.join(root, name);
    const file = rest.join("/");

    if (request.method === "POST") {
      if (fs.existsSync(folder)) throw new Refusal(`There is already a story in stories/${name}.`);
      const texts = JSON.parse((await body(request)).toString("utf8")) as Record<string, string>;
      for (const [one, text] of Object.entries(texts)) if (canWrite(one)) writeSafely(path.join(folder, one), text);
      return json({ path: name, title: name });
    }
    if (!fs.existsSync(path.join(folder, "story.json"))) throw new Refusal(`${name} is not in stories/ any more.`);
    if (request.method === "PUT") {
      if (!canWrite(file)) throw new Refusal(`The editor does not write ${file}.`);
      writeSafely(path.join(folder, file), await body(request));
      return json({});
    }
    if (!file) return json(url.searchParams.has("stamps") ? stamps(folder) : { texts: readTexts(folder), files: stamps(folder) });
    const kind = TYPES[file.split(".").pop() ?? ""];
    if (!kind || !listFiles(folder).includes(file)) throw new Refusal("There is no such file.");
    send(kind, fs.readFileSync(path.join(folder, file)));
  }

  const handle: Connect.NextHandleFunction = (request, response) => {
    answer(request, (type, content) => {
      response.setHeader("content-type", type);
      response.setHeader("cache-control", type === "application/json" ? "no-store" : "max-age=31536000");
      response.end(content);
    }).catch((error: Error) => {
      response.statusCode = error instanceof Refusal ? 400 : 500;
      response.end(error.message);
    });
  };

  return {
    name: "sora-stories",
    configureServer: (server) => void server.middlewares.use("/api/stories", handle),
  };
}

function body(request: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const parts: Buffer[] = [];
    request.on("data", (part: Buffer) => parts.push(part));
    request.on("end", () => resolve(Buffer.concat(parts)));
    request.on("error", reject);
  });
}
