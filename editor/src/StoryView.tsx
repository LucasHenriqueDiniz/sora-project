import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { humanize } from "@core/script.ts";
import type { Story, ValueInfo } from "@core/types.ts";
import { peopleOptions } from "./art";
import { useStudio } from "./store";
import { Field, NewValue, Pick, PlacePick, sceneOptions, SoundPick, TextInput, ValueInput } from "./ui";

/** What the story is as a whole: its title, who is in it and what it remembers. */
export default function StoryView() {
  const { project, edit } = useStudio();
  const { story } = project;
  const [making, setMaking] = useState(false);
  /** Sets a part of the story, or takes it out of the file when it is empty. */
  const put = <K extends "author" | "cover" | "theme">(key: K, value: Story[K] | undefined) =>
    edit((draft) => {
      if (value) draft[key] = value;
      else delete draft[key];
    }, `story-${key}`);
  const setValue = (name: string, part: Partial<ValueInfo>) =>
    edit((draft) => {
      draft.values[name] = Object.fromEntries(Object.entries({ ...draft.values[name], ...part }).filter(([, value]) => value !== undefined && value !== "")) as unknown as ValueInfo;
    }, `value-${name}`);

  return (
    <div className="page narrow">
      <section className="fields">
        <h2>The story</h2>
        <Field label="Title">
          <TextInput value={story.title} onChange={(event) => edit((draft) => (draft.title = event.target.value), "title")} />
        </Field>
        <Field label="Under the title">
          <TextInput value={story.author ?? ""} onChange={(event) => put("author", event.target.value)} />
        </Field>
        <Field label="First scene">
          <Pick label="First scene" value={story.start} options={sceneOptions()} onChange={(start) => start && edit((draft) => (draft.start = start))} />
        </Field>
        <Field label="Music of the title screen">
          <SoundPick kind="music" label="Music of the title screen" none="Silence" value={story.theme} onChange={(theme) => put("theme", theme)} />
        </Field>
        <div className="field">
          <span>Picture of the title screen</span>
          <PlacePick label="Picture of the title screen" value={story.cover} onChange={(cover) => put("cover", cover)} />
        </div>
      </section>

      <section>
        <div className="section-head">
          <h2>What it remembers</h2>
          <button className="button" onClick={() => setMaking(true)}>
            <Plus size={16} /> Value
          </button>
        </div>
        <p className="hint">Choices change these, and conditions look at them. The player only sees the ones that say so.</p>
        <table className="values">
          <thead>
            <tr>
              <th>Name</th>
              <th>Starts as</th>
              <th>The player sees</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {Object.entries(story.values).map(([name, info]) => (
              <tr key={name}>
                <td>
                  <b>{info.label ?? humanize(name)}</b> <code>{name}</code>
                </td>
                <td>
                  <ValueInput label={`${name} starts as`} value={info.start} onChange={(start) => setValue(name, { start })} />
                </td>
                <td>
                  {typeof info.start === "number" ? (
                    <div className="row">
                      <Pick
                        label={`How ${name} shows`}
                        value={info.show}
                        none="Nothing"
                        options={[
                          ["money", "Money"],
                          ["friend", "A friendship"],
                          ["number", "A number"],
                        ]}
                        onChange={(show) => setValue(name, { show: show as ValueInfo["show"], ...(show !== "friend" && { who: undefined }) })}
                      />
                      {info.show === "friend" && <Pick label={`Whose friendship ${name} is`} value={info.who} options={peopleOptions()} onChange={(who) => setValue(name, { who })} />}
                    </div>
                  ) : (
                    <span className="hint">Nothing</span>
                  )}
                </td>
                <td>
                  <button className="icon-button" aria-label={`Delete ${name}`} onClick={() => edit((draft) => delete draft.values[name])}>
                    <Trash2 size={15} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!Object.keys(story.values).length && <p className="hint">Nothing yet.</p>}
      </section>

      <section>
        <h2>Who is in it</h2>
        <p className="hint">The colour goes behind the name while they talk. Their pictures are in Art.</p>
        {Object.entries(story.people).map(([id, person]) => (
          <div className="row person-row" key={id}>
            <input
              type="color"
              aria-label={`Colour of ${person.name}`}
              value={person.color ?? "#ff9b73"}
              onChange={(event) => edit((draft) => (draft.people[id].color = event.target.value), `color-${id}`)}
            />
            <TextInput aria-label={`Name of ${id}`} value={person.name} onChange={(event) => edit((draft) => (draft.people[id].name = event.target.value), `name-${id}`)} />
            <code>{id}</code>
          </div>
        ))}
      </section>
      {making && <NewValue onClose={() => setMaking(false)} />}
    </div>
  );
}
