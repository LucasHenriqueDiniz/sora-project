import { memo } from "react";
import { frames, placeActors, type Frame } from "@core/run.ts";
import type { Choice, Scene } from "@core/types.ts";
import { faceUrl, nameOf, placeUrl } from "./art";

/** One picture of a scene, as the player sees it. It fits whatever room it gets. */
export const Picture = memo(({ frame, choices, words = true }: { frame: Frame | undefined; choices?: Choice[]; words?: boolean }) => {
  const people = frame?.stage.people ?? [];
  const speaking = frame?.say.who && people.some((actor) => actor.who === frame.say.who) ? frame.say.who : undefined;
  const place = placeUrl(frame?.stage.place);
  return (
    <div className="picture">
      {place && <img className="picture-place" src={place} alt="" loading="lazy" draggable={false} />}
      {placeActors(people).map(({ actor, x }) => (
        <img
          key={actor.who}
          className={speaking && speaking !== actor.who ? "picture-actor dimmed" : "picture-actor"}
          style={{ left: `${x * 100}%` }}
          src={faceUrl(actor.who, actor.face)}
          alt=""
          loading="lazy"
          draggable={false}
          // A picture as wide as it is tall, like a cat's, is not a standing person.
          onLoad={({ currentTarget: image }) => image.classList.toggle("small", image.naturalWidth >= image.naturalHeight)}
        />
      ))}
      {words && choices && (
        <div className="picture-choices">
          {choices.map((choice, index) => (
            <span key={index}>{choice.text || "Empty choice"}</span>
          ))}
        </div>
      )}
      {words && frame && (
        <div className="picture-line">
          {frame.say.who && <b>{nameOf(frame.say.who)}</b>}
          <p>{frame.say.text}</p>
        </div>
      )}
    </div>
  );
});
Picture.displayName = "Picture";

/** The picture on screen at a step: a command belongs to the line that comes after it. */
export function frameAt(scene: Scene, step: number) {
  const all = frames(scene);
  const found = all.findIndex((frame) => frame.step >= step);
  const index = found < 0 ? all.length - 1 : found;
  return { all, index, frame: all[index] as Frame | undefined };
}
