import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import type { Scene } from "@engine/lib/story/types";
import { backgroundUrl, nameOf, spriteUrl } from "./assets";
import { useStudio } from "./store";

/** One line of the scene, drawn the way the engine draws it. */
export default function Preview({ id, scene }: { id: string; scene: Scene }) {
  const { line: wanted, setLine, play } = useStudio();
  const last = Math.max(scene.lines.length - 1, 0);
  const index = Math.min(wanted, last);
  const line = scene.lines[index];
  const soFar = scene.lines.slice(0, index + 1);

  const background = soFar.reduce((current, { background: changed }) => changed ?? current, scene.background);
  const cast = (scene.characters ?? []).map((character) => ({
    ...character,
    emotion: soFar.reduce((face, said) => (said.speaker === character.id && said.emotion ? said.emotion : face), character.emotion),
  }));
  const talking = cast.some((character) => character.id === line?.speaker);
  const choices = index === last ? scene.choices ?? [] : [];

  return (
    <div className="preview">
      <div className="preview-stage" style={{ backgroundImage: `url(${backgroundUrl(background) ?? ""})` }}>
        <div className="preview-cast">
          {cast.map((character) => (
            <img
              key={character.id}
              src={spriteUrl(character.id, character.emotion)}
              alt={nameOf(character.id)}
              className={[character.id === "cat" ? "small" : "", talking && character.id !== line?.speaker ? "dimmed" : ""].join(" ")}
            />
          ))}
        </div>
        {choices.length > 0 && (
          <div className="preview-choices">
            {choices.map((choice, position) => (
              <span key={position}>{choice.text || "Empty choice"}</span>
            ))}
          </div>
        )}
        {line && (
          <div className="preview-line">
            {line.speaker && <b>{nameOf(line.speaker)}</b>}
            <p>{line.text || <i>Empty line</i>}</p>
          </div>
        )}
      </div>
      <div className="preview-bar">
        <button className="icon-button" aria-label="Line before" disabled={index === 0} onClick={() => setLine(index - 1)}>
          <ChevronLeft size={18} />
        </button>
        <span>{line ? `Line ${index + 1} of ${scene.lines.length}` : "No lines"}</span>
        <button className="icon-button" aria-label="Line after" disabled={index >= last} onClick={() => setLine(index + 1)}>
          <ChevronRight size={18} />
        </button>
        <div className="spacer" />
        <button className="link" onClick={() => play(id)}>
          <Play size={13} fill="currentColor" /> Play from here
        </button>
      </div>
    </div>
  );
}
