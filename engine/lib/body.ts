import { BODY } from "@core/export.ts";
import type { Body, OpenBody } from "../body/body";

export type { Body } from "../body/body";

let code: Promise<OpenBody> | undefined;
const bodies = new Map<string, Promise<Body>>();

/** The 3D part is big, so it only comes when a story has someone in 3D. */
function loadCode(): Promise<OpenBody> {
  return (code ??= new Promise((resolve, reject) => {
    // An exported game has it in its own page.
    const inside = document.getElementById(BODY)?.textContent;
    const script = document.createElement("script");
    script.src = inside ? URL.createObjectURL(new Blob([inside], { type: "text/javascript" })) : new URL("body.js", document.baseURI).href;
    script.onload = () => resolve((window as unknown as { soraBody: OpenBody }).soraBody);
    script.onerror = () => reject(new Error("The 3D part of the engine is missing."));
    document.head.append(script);
  }));
}

export function getBody(file: string): Promise<Body> {
  const found = bodies.get(file) ?? loadCode().then((open) => open(file));
  bodies.set(file, found);
  return found;
}
