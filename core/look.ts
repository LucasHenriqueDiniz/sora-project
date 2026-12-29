import type { Light, Weather } from "./types.ts";

/**
 * How the light and the weather look. The engine, the editor and the board all draw them
 * from here. One picture of a street is then a morning, a sunset and a rainy night.
 */

interface Tint {
  /** The colour at the top and at the bottom of the picture. */
  top: string;
  bottom: string;
  /** How much of it covers the place, and how much covers everything, people included. */
  place: number;
  all: number;
}

export const TINTS: Record<Light, Tint> = {
  morning: { top: "#ffd9a8", bottom: "#cfe4ff", place: 0.55, all: 0.2 },
  sunset: { top: "#ff8a5c", bottom: "#c4629a", place: 0.7, all: 0.3 },
  night: { top: "#1c2766", bottom: "#3b4390", place: 0.82, all: 0.42 },
  dark: { top: "#0c0b1c", bottom: "#1a1733", place: 0.88, all: 0.6 },
  memory: { top: "#e6c998", bottom: "#cbb0a0", place: 0.8, all: 0.55 },
};

interface Fall {
  /** Pieces on the screen at once. */
  many: number;
  /** Width and height of each one, and how much the sizes vary. */
  size: [width: number, height: number];
  color: string;
  round?: boolean;
  /** Seconds to cross the screen, and how far they drift to the side on the way, in screens. */
  seconds: number;
  drift: number;
  /** They come and go in place instead of falling. */
  glow?: boolean;
}

export const FALLS: Record<Exclude<Weather, "fog">, Fall> = {
  rain: { many: 70, size: [2, 34], color: "rgba(206, 224, 255, 0.55)", seconds: 0.75, drift: 0 },
  storm: { many: 110, size: [2, 46], color: "rgba(206, 224, 255, 0.6)", seconds: 0.55, drift: -0.12 },
  snow: { many: 60, size: [7, 7], color: "rgba(255, 255, 255, 0.9)", round: true, seconds: 9, drift: 0.12 },
  petals: { many: 28, size: [13, 9], color: "rgba(255, 186, 208, 0.95)", round: true, seconds: 8, drift: 0.35 },
  leaves: { many: 22, size: [15, 9], color: "rgba(224, 128, 58, 0.95)", round: true, seconds: 7, drift: 0.45 },
  fireflies: { many: 26, size: [6, 6], color: "rgba(255, 240, 150, 0.95)", round: true, seconds: 5, drift: 0, glow: true },
};

/** The same scattered points every time, so nothing jumps when the screen is drawn again. */
export function scatter(many: number): { x: number; y: number; size: number }[] {
  const part = (number: number) => number - Math.floor(number);
  return Array.from({ length: many }, (_, index) => ({ x: part(index * 0.6180339887 + 0.13), y: part(index * 0.7548776662 + 0.29), size: 0.6 + 0.7 * part(index * 0.5698402909) }));
}

/** The weather standing still, as the address of a picture to lay over the scene. */
export function weatherPicture(weather: Weather): string {
  const inside =
    weather === "fog"
      ? `<linearGradient id="g" x2="0" y2="1"><stop stop-color="#e8eaf2" stop-opacity=".25"/><stop offset=".7" stop-color="#e8eaf2" stop-opacity=".75"/></linearGradient><path fill="url(#g)" d="M0 0h1600v900H0z"/>`
      : scatter(FALLS[weather].many)
          .map(({ x, y, size }) => {
            const [width, height] = FALLS[weather].size.map((side) => side * size * 1.6);
            return `<rect x="${Math.round(x * 1600)}" y="${Math.round(y * 900)}" width="${width.toFixed(1)}" height="${height.toFixed(1)}" rx="${FALLS[weather].round ? (height / 2).toFixed(1) : 1}" fill="${FALLS[weather].color}"/>`;
          })
          .join("");
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${inside}</svg>`).replaceAll("'", "%27")}`;
}

/** The light over a picture, as the style of a layer. `on` says if it goes only over the place or over everything. */
export const tintStyle = (light: Light, on: "place" | "all") =>
  `background:linear-gradient(${TINTS[light].top},${TINTS[light].bottom});opacity:${TINTS[light][on]};mix-blend-mode:multiply`;
