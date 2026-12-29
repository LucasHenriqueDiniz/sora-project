import fs from "node:fs";
import path from "node:path";
import { check } from "./check.ts";
import { loadProject } from "./disk.ts";
import { usedFiles } from "./export.ts";
import { blankStory, emptyLibrary } from "./project.ts";

/**
 * Copies a story into the engine. The engine's bundler only takes files it can see
 * written down, so this also writes the list of them. With no folder it leaves the engine
 * empty, for the editor to fill with the open story. An app for a phone has no 3D, so there
 * the bodies stay out.
 */
export function pack(folder: string | null, output: string, phone = false): string {
  const project = folder ? loadProject(folder) : { story: blankStory("Sora Engine"), library: emptyLibrary(), problems: [], marks: {}, lines: {} };
  const errors = folder ? check(project).filter((problem) => problem.level === "error") : [];
  if (errors.length) throw new Error(`The story has ${errors.length} errors. See them with: node sora.ts check`);

  fs.rmSync(output, { recursive: true, force: true });
  const { story, library } = project;
  const games = Object.fromEntries(Object.values(library.games).map((file) => [file, fs.readFileSync(path.join(folder!, file), "utf8")]));
  const files = usedFiles(story, library, games).filter((file) => !phone || !file.endsWith(".vrm"));
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(output, file)), { recursive: true });
    fs.copyFileSync(path.join(folder!, file), path.join(output, file));
  }
  fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, "story.json"), JSON.stringify({ story, library }));
  fs.writeFileSync(
    path.join(output, "files.ts"),
    `// Written by \`node sora.ts pack\`. Changes here are lost.\nexport const files: Record<string, number> = {\n${files
      .map((file) => `  ${JSON.stringify(file)}: require(${JSON.stringify(`./${file}`)}),`)
      .join("\n")}\n};\n`
  );
  const flat = phone ? Object.keys(library.models).filter((who) => !library.people[who]) : [];
  return [
    `${story.title}: ${Object.keys(story.scenes).length} scenes, ${files.length} files.`,
    ...flat.map((who) => `${who} has only a 3D body, which phones do not show. Take pictures of it first: node sora.ts faces ${who}`),
  ].join("\n");
}
