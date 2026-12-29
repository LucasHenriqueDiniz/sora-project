import { invoke, isTauri } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

/**
 * Where projects live: folders on the computer in the desktop app, and the
 * browser's own storage when the editor runs in a page.
 */

export interface Project {
  path: string;
  name: string;
  author: string;
}

export interface OpenedProject extends Project {
  story: string;
}

export interface RecentProject {
  path: string;
  name: string;
  openedAt: number;
}

export const desktop = isTauri();

const RECENT = "sora:recent";
const SHELF = "sora:projects";

const readJson = <T>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
};

const shelf = () => readJson<Record<string, OpenedProject>>(SHELF, {});

function shelve(project: OpenedProject) {
  try {
    localStorage.setItem(SHELF, JSON.stringify({ ...shelf(), [project.path]: project }));
  } catch {
    throw new Error("The browser has no room left for this project. Download the story to keep it.");
  }
}

/** Rust answers errors as plain text. The rest of the editor expects an Error. */
async function command<T>(name: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(name, args);
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error));
  }
}

export const projectsFolder = () => (desktop ? command<string>("projects_folder") : Promise.resolve(""));

export async function pickFolder(startIn: string): Promise<string | null> {
  return open({ directory: true, title: "Where to keep the project", defaultPath: startIn || undefined });
}

export async function pickProject(): Promise<string | null> {
  return open({ title: "Open a project", filters: [{ name: "Sora project", extensions: ["sora"] }] });
}

export async function createProject(folder: string, name: string, author: string, story: string): Promise<OpenedProject> {
  if (desktop) return command("create_project", { folder, name, author, story });
  if (shelf()[name]) throw new Error(`There is already a project called ${name} in this browser.`);
  const project = { path: name, name, author, story };
  shelve(project);
  return project;
}

export async function openProject(path: string): Promise<OpenedProject> {
  if (desktop) return command("open_project", { path });
  const project = shelf()[path];
  if (!project) throw new Error(`${path} is not in this browser any more.`);
  return project;
}

export async function saveStory(project: Project, story: string): Promise<void> {
  if (desktop) return command("save_story", { path: project.path, story });
  shelve({ ...project, story });
}

export const recentProjects = () => readJson<RecentProject[]>(RECENT, []);

export function remember(project: Project) {
  const others = recentProjects().filter((recent) => recent.path !== project.path);
  const all = [{ path: project.path, name: project.name, openedAt: Date.now() }, ...others].slice(0, 6);
  localStorage.setItem(RECENT, JSON.stringify(all));
}

export function forget(path: string) {
  localStorage.setItem(RECENT, JSON.stringify(recentProjects().filter((recent) => recent.path !== path)));
}

/** In the browser, the way to take a story out as a file. */
export function download(name: string, story: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([story], { type: "application/json" }));
  link.download = `${name}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
