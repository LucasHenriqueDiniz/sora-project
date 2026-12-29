import { Platform } from "react-native";
import { colors } from "@/constants/theme";
import { isTyping } from "./keys";
import { usePlayer } from "./player";

/** The arrows go from one button to the next, and a gamepad does what the keys do. Only in a browser: a phone has fingers. */

type Way = [x: number, y: number];
const WAYS: Record<string, Way> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** What each button of a gamepad does, by its number in the layout every browser follows. The first one picks. */
const PICK = "Enter";
const BUTTONS: Record<number, string> = { 0: PICK, 1: "Back", 2: "a", 3: "l", 4: "h", 5: "s", 9: "Escape", 12: "ArrowUp", 13: "ArrowDown", 14: "ArrowLeft", 15: "ArrowRight" };
/** How far the stick has to go, and how long a direction is held before it repeats, in milliseconds. */
const TILT = 0.6;
const HOLD = 420;
const REPEAT = 140;

const all = (from: ParentNode, what: string) => Array.from(from.querySelectorAll<HTMLElement>(what)).filter((one) => one.getAttribute("aria-disabled") !== "true" && one.getClientRects().length > 0);
const isClose = (one: HTMLElement) => one.dataset.testid === "close";

/** What is in front of the story, when there is something: a sheet, or a video, a game or a question. */
const front = () => all(document, "[aria-modal=true]").pop() ?? all(document, "[data-testid=room]").pop();

/** Where the arrows can go. While the story plays they turn its pages, so only what can be picked counts. */
function reach(): { on: HTMLElement[]; aside: boolean } {
  const { screen, progress } = usePlayer.getState();
  const room = front();
  if (room || screen === "title" || progress?.ended) return { on: all(room ?? document, "button, a, [role=button], [role=radio]"), aside: true };
  const points = all(document, "[data-testid=point]");
  const choices = all(document, "[data-testid=choice]");
  // Choices in pairs have a side to go to. One under the other they have none.
  const pairs = new Set(choices.map((one) => one.getBoundingClientRect().top)).size < choices.length;
  return { on: [...points, ...choices], aside: points.length > 0 || pairs };
}

const gap = (from: number, to: number, otherFrom: number, otherTo: number) => Math.max(0, otherFrom - to, from - otherTo);

/** The closest one that way. What is straight ahead comes before what is to the side. */
function nearest(here: HTMLElement, on: HTMLElement[], [x, y]: Way): HTMLElement | undefined {
  const a = here.getBoundingClientRect();
  let best: HTMLElement | undefined;
  let least = Infinity;
  for (const one of on) {
    const b = one.getBoundingClientRect();
    const [right, down] = [b.left + b.width / 2 - a.left - a.width / 2, b.top + b.height / 2 - a.top - a.height / 2];
    if (one === here || right * x + down * y < 2) continue;
    const [across, along] = [gap(a.left, a.right, b.left, b.right), gap(a.top, a.bottom, b.top, b.bottom)];
    const far = (x ? across + along * 3 : along + across * 3) + Math.hypot(right, down) * 0.1;
    if (far < least) [best, least] = [one, far];
  }
  return best;
}

/** Moves the focus. False when the arrow means something else here. */
function move(way: Way): boolean {
  const { on, aside } = reach();
  if (!on.length || (way[0] && !aside)) return false;
  const here = on.find((one) => one === document.activeElement);
  const next = here ? nearest(here, on, way) : on.find((one) => !isClose(one));
  if (next) next.focus();
  else front()?.querySelectorAll("div").forEach((part) => /auto|scroll/.test(getComputedStyle(part).overflowY) && part.scrollBy({ top: way[1] * 160, behavior: "smooth" }));
  return true;
}

function press(key: string, repeat: boolean) {
  const { on } = reach();
  const focused = on.find((one) => one === document.activeElement);
  if (key === PICK) {
    if (repeat) return;
    if (focused) return focused.click();
    if (on.length) return void move([0, 1]);
  }
  if (key === "Back") key = front() ? "Escape" : "PageUp";
  const to = document.activeElement ?? document.body;
  for (const kind of ["keydown", "keyup"]) to.dispatchEvent(new KeyboardEvent(kind, { key, repeat, bubbles: true, cancelable: true }));
}

export function initPad() {
  if (Platform.OS !== "web") return () => {};
  const root = document.documentElement;
  // Whoever uses the keys sees where they are. Whoever clicks does not need to.
  const style = document.head.appendChild(document.createElement("style"));
  style.textContent = `:focus { outline: none } [data-keys] :is(button, a, input, [role]):focus { outline: 3px solid ${colors.sky}; outline-offset: 2px }`;

  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Tab" || event.key in WAYS) root.dataset.keys = "";
    if (!(event.key in WAYS) || event.ctrlKey || event.metaKey || event.altKey || isTyping(event) || !move(WAYS[event.key])) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const onTouch = () => delete root.dataset.keys;

  const held = new Map<string, number>();
  let loop = 0;
  const poll = () => {
    const pads = navigator.getGamepads().filter((pad) => pad?.connected);
    const down = new Set<string>();
    for (const pad of pads) {
      pad!.buttons.forEach((button, index) => button.pressed && BUTTONS[index] && down.add(BUTTONS[index]));
      const [x = 0, y = 0] = pad!.axes;
      if (Math.max(Math.abs(x), Math.abs(y)) > TILT) down.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? "ArrowRight" : "ArrowLeft") : y > 0 ? "ArrowDown" : "ArrowUp");
    }
    const now = performance.now();
    for (const key of [...held.keys()]) if (!down.has(key)) held.delete(key);
    for (const key of down) {
      const again = held.get(key);
      if (again !== undefined && (!(key in WAYS) || now < again)) continue;
      held.set(key, now + (again === undefined ? HOLD : REPEAT));
      root.dataset.keys = "";
      press(key, again !== undefined);
    }
    loop = pads.length ? requestAnimationFrame(poll) : 0;
  };
  const onPad = () => {
    if (!loop) poll();
  };

  onPad();
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onTouch, true);
  window.addEventListener("gamepadconnected", onPad);
  return () => {
    cancelAnimationFrame(loop);
    style.remove();
    window.removeEventListener("keydown", onKey, true);
    window.removeEventListener("pointerdown", onTouch, true);
    window.removeEventListener("gamepadconnected", onPad);
  };
}
