import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { humanize } from "@core/script.ts";
import type { Show, Story, ValueInfo } from "@core/types.ts";
import { useStudio } from "./store";
import { Field, NewValue, NumberInput, PersonPick, Pick, PlacePick, sceneOptions, SoundPick, TextArea, TextInput, today, useKeys, ValueInput } from "./ui";

/** The languages the buttons of the game speak: engine/lib/words.ts. */
const LANGUAGES: [string, string][] = [
  ["en", "English"],
  ["pt", "Português"],
  ["es", "Español"],
];
/** How the player can see a value, by what it is. */
const LOOKS: Record<string, [Show, string][]> = {
  number: [
    ["number", "A number"],
    ["money", "Money"],
    ["bar", "A bar"],
    ["friend", "A friendship"],
    ["item", "Something they carry, and how many"],
    ["date", "A day of the calendar"],
  ],
  boolean: [["item", "Something they carry"]],
  string: [],
};

/** What the story is as a whole: its title screen, what it remembers and who made it. */
export default function StoryView() {
  const { project, edit } = useStudio();
  const { story } = project;
  const [making, setMaking] = useState(false);
  /** Sets a part of the story, or takes it out of the file when it is empty. */
  const put = <K extends "author" | "cover" | "theme" | "language">(key: K, value: Story[K] | undefined) =>
    edit((draft) => {
      if (value) draft[key] = value;
      else delete draft[key];
    }, `story-${key}`);
  const credits = story.credits ?? [];
  const setCredits = (next: typeof credits, key?: string) =>
    edit((draft) => {
      if (next.length) draft.credits = next;
      else delete draft.credits;
    }, key);
  const language = story.language ?? "en";
  const words = Object.entries(story.words ?? {});
  const setWords = (next: typeof words, key?: string) =>
    edit((draft) => {
      if (next.length) draft.words = Object.fromEntries(next);
      else delete draft.words;
    }, key);

  return (
    <main className="page narrow">
      <section className="fields">
        <h2>The title screen</h2>
        <Field label="Title">
          <TextInput value={story.title} onChange={(event) => edit((draft) => (draft.title = event.target.value), "title")} />
        </Field>
        <Field label="Under the title">
          <TextInput value={story.author ?? ""} onChange={(event) => put("author", event.target.value)} />
        </Field>
        <div className="field">
          <span>Picture</span>
          <PlacePick label="Picture of the title screen" value={story.cover} onChange={(cover) => put("cover", cover)} />
        </div>
        <Field label="Music">
          <SoundPick kind="music" label="Music of the title screen" none="Silence" value={story.theme} onChange={(theme) => put("theme", theme)} />
        </Field>
        <Field label="First scene">
          <Pick label="First scene" value={story.start} options={sceneOptions()} onChange={(start) => start && edit((draft) => (draft.start = start))} />
        </Field>
        <Field label="Language of the story. The buttons of the game follow it">
          <Pick
            label="Language of the story"
            value={language}
            options={LANGUAGES.some(([id]) => language.startsWith(id)) ? LANGUAGES : [...LANGUAGES, [language, `${language}, with buttons in English`]]}
            onChange={(picked) => put("language", picked)}
          />
        </Field>
      </section>

      <section>
        <div className="section-head">
          <h2>What it remembers</h2>
          <button className="button" onClick={() => setMaking(true)}>
            <Plus size={16} /> Something new
          </button>
        </div>
        <p className="hint">Choices and games change these, and the story can go one way or another because of them.</p>
        <div className="values">
          {Object.entries(story.values).map(([name, info]) => (
            <ValueCard key={name} name={name} info={info} />
          ))}
        </div>
        {!Object.keys(story.values).length && <p className="hint">Nothing yet. Money, a key, a friendship or whether they saved the cat all go here.</p>}
      </section>

      <section>
        <div className="section-head">
          <h2>Words it explains</h2>
          <button className="button" disabled={NEW_WORD in (story.words ?? {})} onClick={() => setWords([...words, [NEW_WORD, ""]])}>
            <Plus size={16} /> Word
          </button>
        </div>
        <p className="hint">A place, a legend, a word of another language. It stands out when someone says it, and a tap opens what it means.</p>
        <Words words={words} set={setWords} />
      </section>

      <section>
        <div className="section-head">
          <h2>Credits</h2>
          <button className="button" onClick={() => setCredits([...credits, { what: "", who: "" }])}>
            <Plus size={16} /> Credit
          </button>
        </div>
        <p className="hint">The title screen has a button that lists them.</p>
        {credits.map((credit, index) => (
          <div className="row credit" key={index}>
            <TextInput aria-label="What" placeholder="Music" value={credit.what} onChange={(event) => setCredits(credits.map((one, at) => (at === index ? { ...one, what: event.target.value } : one)), `credit-${index}`)} />
            <TextInput aria-label="Who" placeholder="Who made it, and under which license" value={credit.who} onChange={(event) => setCredits(credits.map((one, at) => (at === index ? { ...one, who: event.target.value } : one)), `credit-${index}`)} />
            <button className="icon-button" aria-label="Remove this credit" onClick={() => setCredits(credits.filter((_, at) => at !== index))}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </section>
      {making && <NewValue onClose={() => setMaking(false)} />}
    </main>
  );
}

const NEW_WORD = "New word";

function Words({ words, set }: { words: [string, string][]; set: (next: [string, string][], key?: string) => void }) {
  const keys = useKeys(words);
  const put = (index: number, next: [string, string], key: string) => set(words.map((one, at) => (at === index ? next : one)), key);
  return words.map(([word, about], index) => (
    <div className="row credit" key={keys[index]}>
      <TextInput
        aria-label="Word"
        autoFocus={word === NEW_WORD}
        value={word}
        onFocus={(event) => word === NEW_WORD && event.target.select()}
        onChange={(event) => {
          const next = event.target.value.trim();
          // One with no letters, or the name of another, waits for the rest of it.
          if (next && !words.some(([one], at) => one === next && at !== index)) put(index, [next, about], `word-${index}`);
        }}
      />
      <TextInput aria-label={`What ${word} means`} placeholder="What it means" value={about} onChange={(event) => put(index, [word, event.target.value], `word-about-${index}`)} />
      <button className="icon-button" aria-label={`Remove ${word}`} onClick={() => set(words.filter((_, at) => at !== index))}>
        <Trash2 size={15} />
      </button>
    </div>
  ));
}

function ValueCard({ name, info }: { name: string; info: ValueInfo }) {
  const { project, edit } = useStudio();
  const people = Object.keys(project.story.people);
  const set = (part: Partial<ValueInfo>, key?: string) =>
    edit((draft) => {
      const { start, ...rest } = { ...draft.values[name], ...part };
      draft.values[name] = { start, ...(Object.fromEntries(Object.entries(rest).filter(([, value]) => value !== undefined && value !== "")) as Partial<ValueInfo>) };
    }, key && `value-${name}-${key}`);
  const looks = LOOKS[typeof info.start].filter(([show]) => show !== "friend" || people.length);
  /** Each way to show it keeps only what it needs, and starts with what it cannot go without. */
  const showAs = (show: Show | undefined) =>
    set({
      show,
      who: show === "friend" ? info.who ?? people[0] : undefined,
      max: show === "bar" ? info.max ?? 10 : undefined,
      from: show === "date" ? info.from ?? today() : undefined,
      unit: show === "money" || show === "number" ? info.unit : undefined,
      about: show === "item" ? info.about : undefined,
      always: show && info.always,
    });
  const check = (key: "always" | "keep", label: string, title: string) => (
    <label className="check" title={title}>
      <input type="checkbox" checked={Boolean(info[key])} onChange={(event) => set({ [key]: event.target.checked || undefined })} /> {label}
    </label>
  );

  return (
    <article className="value">
      <div className="row">
        <TextInput className="value-name" aria-label={`What the player reads for ${name}`} value={info.label ?? humanize(name)} onChange={(event) => set({ label: event.target.value === humanize(name) ? undefined : event.target.value }, "label")} />
        <code title="What the script calls it">{name}</code>
        <div className="spacer" />
        <button className="icon-button" aria-label={`Delete ${name}`} title="Delete" onClick={() => edit((draft) => void delete draft.values[name])}>
          <Trash2 size={15} />
        </button>
      </div>
      <div className="row wrap">
        <span className="hint">Starts as</span>
        <ValueInput label={`${name} starts as`} value={info.start} onChange={(start) => set({ start }, "start")} />
        {looks.length > 0 && (
          <>
            <span className="hint">The player sees</span>
            <Pick label={`How ${name} shows`} value={info.show} none="Nothing" options={looks} onChange={(show) => showAs(show as Show | undefined)} />
          </>
        )}
        {info.show === "friend" && <PersonPick label={`Whose friendship ${name} is`} value={info.who} onChange={(who) => who && set({ who })} />}
        {info.show === "bar" && (
          <>
            <span className="hint">full at</span>
            <NumberInput label={`${name} is full at`} min={1} value={info.max ?? 10} onChange={(max) => max > 0 && set({ max }, "max")} />
          </>
        )}
        {info.show === "date" && (
          <>
            <span className="hint">from</span>
            <input type="date" aria-label={`The first day of ${name}`} value={info.from ?? ""} onChange={(event) => event.target.value && set({ from: event.target.value }, "from")} />
          </>
        )}
        {(info.show === "money" || info.show === "number") && <TextInput className="unit" aria-label={`Sign before ${name}`} title="Goes before the number" placeholder="$" value={info.unit ?? ""} onChange={(event) => set({ unit: event.target.value }, "unit")} />}
        {info.show && check("always", "Always on screen", "Without this, it is only in the menu of the game")}
        {check("keep", "Stays for the next time", "It is still there when the player starts over, for what only a second time through can open")}
      </div>
      {info.show === "item" && <TextArea rows={2} aria-label={`What the player reads about ${name}`} placeholder="What the player reads when they look at it" value={info.about ?? ""} onChange={(event) => set({ about: event.target.value.replace(/\n/g, " ") }, "about")} />}
    </article>
  );
}
