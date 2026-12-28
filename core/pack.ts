import fs from "node:fs";
import path from "node:path";
import { check } from "./check.ts";
import { loadProject } from "./disk.ts";

/**
 * Copies a story into the engine. The engine's bundler only takes files it can see
 * written down, so this also writes the list of them.
 */
export function pack(folder: string, output: string): string {
  const project = loadProject(folder);
  const errors = check(project).filter((problem) => problem.level === "error");
  if (errors.length) throw new Error(`The story has ${errors.length} errors. See them with: node sora.ts check`);

  fs.rmSync(output, { recursive: true, force: true });
  const { story, library } = project;
  const files = [
    ...Object.values(library.places),
    ...Object.values(library.people).flatMap((faces) => Object.values(faces)),
    ...Object.values(library.music),
    ...Object.values(library.sounds),
    ...Object.values(library.voices),
  ];
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(output, file)), { recursive: true });
    fs.copyFileSync(path.join(folder, file), path.join(output, file));
  }
  fs.writeFileSync(path.join(output, "story.json"), JSON.stringify({ story, library }));
  fs.writeFileSync(
    path.join(output, "files.ts"),
    `// Written by \`node sora.ts pack\`. Changes here are lost.\nexport const files: Record<string, number> = {\n${files
      .map((file) => `  ${JSON.stringify(file)}: require(${JSON.stringify(`./${file}`)}),`)
      .join("\n")}\n};\n`
  );
  return `${story.title}: ${Object.keys(story.scenes).length} scenes, ${files.length} files.`;
}
