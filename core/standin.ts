import { facePath, type Project } from "./project.ts";
import { humanize } from "./script.ts";

/**
 * What stands in for a picture nobody has drawn yet, so a story can be played, and seen
 * whole, before its art. The engine draws the same thing in engine/components/StandIn.tsx.
 */

/** Places that need no picture. */
export const PLAIN: Record<string, string> = { black: "#000000", white: "#ffffff" };

/** Each name has colours of its own, always the same. */
export function tones(name: string) {
  let hue = 7;
  for (const letter of name) hue = (hue * 31 + letter.codePointAt(0)!) % 360;
  return { high: `hsl(${hue}, 36%, 44%)`, low: `hsl(${(hue + 35) % 360}, 42%, 17%)`, body: `hsl(${hue}, 52%, 72%)` };
}

type Told = Pick<Project, "story" | "library">;
type Link = (file: string) => string;

/** The address of a place's picture. `link` turns a file of the story into one. A `small` one has no room to say what it will be. */
export function placePicture({ story, library }: Told, name: string, link: Link, small = false): string {
  if (library.places[name]) return link(library.places[name]);
  if (Object.hasOwn(PLAIN, name)) return svg(16, 9, `<path fill="${PLAIN[name]}" d="M0 0h16v9H0z"/>`);
  const { high, low } = tones(name);
  const about = small ? [] : wrap(story.wanted?.[`places/${name}`] ?? "", 44).slice(0, 4);
  return svg(
    1600,
    900,
    `<linearGradient id="g" x2="0" y2="1"><stop stop-color="${high}"/><stop offset="1" stop-color="${low}"/></linearGradient><path fill="url(#g)" d="M0 0h1600v900H0z"/><g fill="#fff3e6"><text x="60" y="125" font-size="92" font-weight="700">${escape(humanize(name))}</text>${about
      .map((line, index) => `<text x="60" y="${200 + index * 58}" font-size="46" opacity=".85">${escape(line)}</text>`)
      .join("")}</g>`
  );
}

/** The address of someone's picture. */
export function personPicture({ story, library }: Told, who: string, face: string | undefined, link: Link): string {
  const file = facePath(library, who, face);
  if (file) return link(file);
  const name = story.people[who]?.name ?? who;
  const color = story.people[who]?.color ?? tones(who).body;
  return svg(
    600,
    1300,
    `<g fill="${escape(color)}" stroke="#fff3e6" stroke-width="9"><path d="M90 1320V620Q90 395 300 395T510 620V1320Z"/><circle cx="300" cy="205" r="155"/></g><g fill="#17122b" text-anchor="middle"><circle cx="245" cy="215" r="14"/><circle cx="355" cy="215" r="14"/><text x="300" y="565" font-size="${Math.min(76, 640 / name.length)}" font-weight="700">${escape(name)}</text><text x="300" y="640" font-size="54">${escape(face ? humanize(face).toLowerCase() : "")}</text></g>`
  );
}

/** The address of the picture of something the player can have. */
export function itemPicture({ story, library }: Told, name: string, link: Link): string {
  if (library.items[name]) return link(library.items[name]);
  const { high, body } = tones(name);
  const label = story.values[name]?.label ?? humanize(name);
  return svg(300, 300, `<rect width="300" height="300" rx="48" fill="${high}"/><text x="150" y="205" font-size="160" font-weight="700" text-anchor="middle" fill="${body}">${escape([...label][0]?.toUpperCase() ?? "")}</text>`);
}

const svg = (width: number, height: number, inside: string) =>
  `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="system-ui,sans-serif">${inside}</svg>`).replaceAll("'", "%27")}`;

export const escape = (text: string) => text.replace(/[&<>"']/g, (letter) => `&#${letter.charCodeAt(0)};`);

/** Breaks a text in lines of about this many letters. */
function wrap(text: string, letters: number): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && last.length + word.length < letters) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}
