import { convertFileSrc, invoke, isTauri } from "@tauri-apps/api/core";
import { open as openDialog } from "@tauri-apps/plugin-dialog";

/**
 * Where stories live. In the desktop app they are folders anywhere on the computer. In the
 * browser they are the ones in stories/, read and written through the editor's own server.
 */

export interface Folder {
  texts: Record<string, string>;
  /** Every file of the story, with when it last changed. */
  files: Record<string, number>;
}

export interface Known {
  /** A path on the computer, or the name of a folder in stories/. */
  path: string;
  title: string;
}

interface Disk {
  list: () => Promise<Known[]>;
  read: (path: string) => Promise<Folder>;
  /** When each file last changed, to notice what others write. */
  stamps: (path: string) => Promise<Record<string, number>>;
  write: (path: string, file: string, content: string | Uint8Array) => Promise<void>;
  /** Makes the folder and gives back its path. */
  create: (name: string, texts: Record<string, string>, inside?: string) => Promise<string>;
  address: (path: string, file: string, stamp: number) => string;
  /** Puts an exported game in the Downloads folder and gives back where it is. */
  saveGame: (name: string, page: string) => Promise<string>;
  showGame: (file: string, how: "folder" | "game") => Promise<void>;
}

export const desktop = isTauri();

const RECENT = "sora:recent";
const recent = (): Known[] => {
  try {
    return JSON.parse(localStorage.getItem(RECENT) ?? "[]") as Known[];
  } catch {
    return [];
  }
};

export function remember(known: Known) {
  localStorage.setItem(RECENT, JSON.stringify([known, ...recent().filter((one) => one.path !== known.path)].slice(0, 8)));
}
export function forget(path: string) {
  localStorage.setItem(RECENT, JSON.stringify(recent().filter((one) => one.path !== path)));
}

/** Rust answers errors as plain text. The rest of the editor expects an Error. */
async function command<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(name, args);
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  }
}

async function ask<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    // The server only takes changes with this header, which another site cannot send.
    response = await fetch(`/api/stories${url}`, { ...options, headers: { "x-sora": "1" } });
  } catch {
    throw new Error("The editor's server is not running. Start it again with npm run dev.");
  }
  if (!response.ok) throw new Error((await response.text()) || "The editor's server could not do that.");
  return response.json() as Promise<T>;
}

const encode = (file: string) => file.split("/").map(encodeURIComponent).join("/");

export const disk: Disk = desktop
  ? {
      list: async () => recent(),
      read: (path) => command("read_story", { path }),
      stamps: (path) => command("list_files", { path }),
      write: (path, file, content) =>
        typeof content === "string" ? command("write_text", { path, file, text: content }) : command("import_file", { path, file, data: Array.from(content) }),
      create: (name, texts, inside) => command("create_story", { folder: inside, name, texts }),
      address: (path, file, stamp) => `${convertFileSrc(`${path}/${file}`)}?${stamp}`,
      saveGame: (name, page) => command("save_game", { name, page }),
      showGame: (file, how) => command("show_game", { file, how }),
    }
  : {
      list: () => ask(""),
      read: (path) => ask(`/${path}`),
      stamps: (path) => ask(`/${path}?stamps`),
      write: (path, file, content) => ask(`/${path}/${encode(file)}`, { method: "PUT", body: content as BodyInit }),
      create: async (name, texts) => (await ask<Known>(`/${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify(texts) })).path,
      address: (path, file, stamp) => `/api/stories/${path}/${encode(file)}?${stamp}`,
      saveGame: (name, page) => ask(`?game=${encodeURIComponent(name)}`, { method: "POST", body: page }),
      showGame: (file, how) => ask(`?show=${how}`, { method: "POST", body: file }),
    };

export const storiesFolder = () => command<string>("stories_folder");
/** The stories that come with the desktop app. */
export const SAMPLES = { tour: "See what it can do", "a-day-with-rin": "Read a short story" } as const;
export const openSample = (name: keyof typeof SAMPLES, inside: string) => command<string>("copy_sample", { folder: inside, name });
export const pickFolder = (title: string, startIn?: string) => openDialog({ directory: true, title, defaultPath: startIn }) as Promise<string | null>;
