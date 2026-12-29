import fs from "node:fs";
import path from "node:path";
import { check } from "./check.ts";
import { loadProject } from "./disk.ts";
import { usedFiles } from "./export.ts";
import { blankStory } from "./project.ts";

/**
 * Copies a story into the engine. The engine's bundler only takes files it can see
 * written down, so this also writes the list of them. With no folder it leaves the engine
 * empty, for the editor to fill with the open story.
 */
export function pack(folder: string | null, output: string): string {
  const project = folder ? loadProject(folder) : { story: blankStory("Sora Engine"), library: { places: {}, people: {}, music: {}, sounds: {}, voices: {} }, problems: [], marks: {} };
  const errors = folder ? check(project).filter((problem) => problem.level === "error") : [];
  if (errors.length) throw new Error(`The story has ${errors.length} errors. See them with: node sora.ts check`);

  fs.rmSync(output, { recursive: true, force: true });
  const { story, library } = project;
  const files = usedFiles(story, library);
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
  return `${story.title}: ${Object.keys(story.scenes).length} scenes, ${files.length} files.`;
}
