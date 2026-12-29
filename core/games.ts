import { everyStep, everyTest } from "./run.ts";
import { humanize } from "./script.ts";
import type { Ask, Play, Story, Value } from "./types.ts";

/**
 * Games in the middle of a story. Each one is a web page of its own, in a single file. The
 * engine opens it in a room apart, hands it what the story remembers as `sora`, and goes on
 * with whatever it gives to `sora.end()`. Nothing else goes in or out.
 */

export interface GameSetup {
  /** What the story remembers. */
  values: Record<string, Value>;
  /** What the script asked for: `@play timing hits level=3`. */
  options: Record<string, Value>;
  /** The kind of answer the story waits for. */
  wants: "number" | "boolean" | "string" | "nothing";
  /** The pictures and sounds the page asks for with `sora.art("places/street")`, by path. */
  art: Record<string, string>;
  language: string;
}

/** Colours of the engine, for a game to look like part of it without trying. */
const STYLE =
  ":root{--ink:#17122b;--night:#221a3d;--dusk:#35295c;--cream:#fff3e6;--haze:#c3b6dc;--coral:#ff9b73;--sky:#a9e4dd}*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}html,body{height:100%;margin:0}body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:72px 20px 24px;background:rgba(23,18,43,.72);color:var(--cream);font:600 18px/1.4 Nunito,ui-rounded,system-ui,sans-serif;text-align:center;user-select:none;touch-action:manipulation}h1{margin:0;font-size:26px}p{margin:0;color:var(--haze)}button{min-height:52px;padding:10px 26px;border:0;border-radius:26px;background:var(--cream);color:var(--ink);font:inherit;cursor:pointer}button:hover,button:focus-visible{background:var(--coral);outline:0}";

/** Nothing comes from outside the page nor goes out of it. A game that needs the internet stops here, and not on the phone of a player. */
const SHUT = `<meta http-equiv="Content-Security-Policy" content="default-src 'unsafe-inline' 'unsafe-eval' data: blob:">`;

/** Puts a game and what it needs in one page. Its own style comes later, so it wins. */
export function gamePage(html: string, setup: GameSetup): string {
  const data = JSON.stringify(setup).replaceAll("<", "\\u003c");
  const head = `<meta charset="utf-8">${SHUT}<meta name="viewport" content="width=device-width,initial-scale=1"><style>${STYLE}</style><script>(()=>{const setup=${data};let over=false;const send=(what)=>{const text=JSON.stringify(what);window.ReactNativeWebView?window.ReactNativeWebView.postMessage(text):parent.postMessage(text,"*")};window.sora={values:setup.values,options:setup.options,wants:setup.wants,language:setup.language,art:(name)=>setup.art[name],end:(result=true)=>{if(!over){over=true;send({sora:"game",result})}}};addEventListener("error",(event)=>send({sora:"game",error:event.message}))})()</script>`;
  const at = /<head[^>]*>/i.exec(html) ?? /<html[^>]*>/i.exec(html) ?? /^\s*<!doctype[^>]*>/i.exec(html);
  if (!at) return `<!doctype html>${head}${html}`;
  const end = at.index + at[0].length;
  return html.slice(0, end) + head + html.slice(end);
}

/** The art and sound a game takes from the story: `places/street`, `people/rin/happy`. */
export const artOf = (html: string): string[] => [...new Set([...html.matchAll(/sora\.art\(\s*["'`]([\w/-]+)["'`]\s*\)/g)].map((match) => match[1]))];

/** What a game or a question can give back, as far as the story cares. */
export function outcomes(story: Story, stop: Play | Ask): Value[] {
  const name = stop.do === "play" ? stop.value : stop.name;
  const start = story.values[name ?? ""]?.start;
  if (name === undefined || start === undefined) return [];
  if (typeof start === "boolean") return [true, false];
  const tests = everyTest(story).filter((test) => test.name === name);
  if (typeof start === "string") return [...new Set([...tests.map((test) => test.value), start || "Alex"])];
  if (stop.do === "play" && BUILT_IN[stop.game]) {
    const most = BUILT_IN[stop.game].most(stop.options ?? {});
    return Array.from({ length: most + 1 }, (_, at) => most - at);
  }
  // Each side of everything the story compares it with, whatever gets added to it on the way there.
  const added = [0, ...everyStep(story).flatMap((step) => (step.do === "set" && step.name === name && step.how !== "=" ? Number(step.value) * (step.how === "+" ? 1 : -1) : []))];
  const near = tests.flatMap(({ is, value }) => [Number(value), Number(value) + (is === ">=" || is === "<" ? -1 : 1)]).flatMap((edge) => added.map((more) => edge - more));
  return [...new Set(near.length ? near : [1])].sort((a, b) => b - a);
}

/** What a player would type after `--pick`, or in a stand-in game, for each one. */
export const writeOutcome = (name: string | undefined, value: Value) => `${name}=${value}`;

const say = (words: Record<string, Record<string, string>>) => `const say=(${JSON.stringify(words)})[sora.language]||${JSON.stringify(words.en)};`;

/** The games that come with the engine. A file with the same name in `games/` takes their place. */
export const BUILT_IN: Record<string, { about: string; most: (options: Record<string, Value>) => number; html: string }> = {
  timing: {
    most: ({ rounds }) => Number(rounds) || 3,
    about: "Stop the light inside the mark. Options: level, from 1 to 5, and rounds. Gives how many went in, or if at least half did.",
    html: `<h1 id="t"></h1><div id="bar"><i id="zone"></i><b id="needle"></b></div><p id="dots"></p><button id="go"></button>
<style>#bar{position:relative;width:min(560px,100%);height:58px;border-radius:29px;background:var(--dusk);overflow:hidden}#zone{position:absolute;top:0;bottom:0;background:var(--sky)}#needle{position:absolute;top:0;bottom:0;width:8px;margin-left:-4px;border-radius:4px;background:var(--coral)}#dots{font-size:26px;letter-spacing:8px}.hit #zone{background:#fff}.miss #bar{animation:s .3s}@keyframes s{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}</style>
<script>${say({
      en: { title: "Stop the light inside the mark", stop: "Stop" },
      pt: { title: "Pare a luz dentro da marca", stop: "Parar" },
      es: { title: "Para la luz dentro de la marca", stop: "Parar" },
    })}
const $=(id)=>document.getElementById(id),level=Math.min(5,Math.max(1,Number(sora.options.level)||2)),rounds=Number(sora.options.rounds)||3;let done=[],wide=0,left=0,began=0,still=false;
$("t").textContent=say.title;$("go").textContent=say.stop;
const at=()=>{const turn=((performance.now()-began)/1000)*(0.35+level*0.17)%2;return turn<1?turn:2-turn};
const next=()=>{wide=Math.max(.09,.3-level*.03-done.length*.03);left=.1+Math.random()*(.8-wide);$("zone").style.left=left*100+"%";$("zone").style.width=wide*100+"%";began=performance.now();still=false;document.body.className="";$("dots").textContent=Array.from({length:rounds},(_,i)=>i<done.length?(done[i]?"●":"×"):"○").join("")};
const stop=()=>{if(still)return;still=true;const now=at(),hit=now>=left&&now<=left+wide;done.push(hit);$("needle").style.left=now*100+"%";document.body.className=hit?"hit":"miss";
setTimeout(()=>{if(done.length<rounds)return next();const hits=done.filter(Boolean).length;sora.end(sora.wants==="number"?hits:hits*2>=rounds)},done.length<rounds?650:900)};
$("go").onclick=stop;addEventListener("keydown",(e)=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();if(!e.repeat)stop()}});
(function draw(){if(!still)$("needle").style.left=at()*100+"%";requestAnimationFrame(draw)})();next();</script>`,
  },
  memory: {
    most: ({ pairs }) => Math.min(10, Math.max(2, Number(pairs) || 6)),
    about: "Find the pairs before the time is up. Options: pairs, from 2 to 10, and time in seconds. Gives how many pairs were found, or if all were.",
    html: `<h1 id="t"></h1><div id="cards"></div><div id="time"><i id="left"></i></div>
<style>#cards{display:grid;gap:10px;width:min(560px,100%)}#cards button{aspect-ratio:1;min-height:0;padding:0;border-radius:16px;background:var(--dusk);font-size:clamp(24px,8vw,44px);color:transparent}#cards button.up{background:var(--cream);color:initial}#cards button.found{opacity:.45}#time{width:min(560px,100%);height:10px;border-radius:5px;background:var(--dusk);overflow:hidden}#left{display:block;height:100%;background:var(--sky)}</style>
<script>${say({ en: { title: "Find the pairs" }, pt: { title: "Ache os pares" }, es: { title: "Encuentra las parejas" } })}
const pairs=Math.min(10,Math.max(2,Number(sora.options.pairs)||6)),time=Number(sora.options.time)||60;document.getElementById("t").textContent=say.title;
const all=["🌙","🍎","🐱","🌸","⭐","🍀","🔔","🎈","🐟","🍓"].slice(0,pairs),deck=[...all,...all].map((c)=>[Math.random(),c]).sort((a,b)=>a[0]-b[0]).map((c)=>c[1]);
const box=document.getElementById("cards");box.style.gridTemplateColumns="repeat("+(deck.length>12?5:deck.length>4?4:2)+",1fr)";let open=[],found=0,over=false;const began=Date.now();
const finish=()=>{if(over)return;over=true;setTimeout(()=>sora.end(sora.wants==="number"?found:found===pairs),700)};
deck.forEach((face,i)=>{const card=document.createElement("button");card.setAttribute("aria-label",String(i+1));card.onclick=()=>{if(over||open.length>1||card.className)return;card.className="up";card.textContent=face;open.push(card);if(open.length<2)return;
const [a,b]=open;if(a.textContent===b.textContent){a.className=b.className="up found";found++;open=[];if(found===pairs)finish()}else setTimeout(()=>{a.className=b.className="";a.textContent=b.textContent="";open=[]},750)};box.append(card)});
(function draw(){const left=1-(Date.now()-began)/1000/time;document.getElementById("left").style.width=Math.max(0,left)*100+"%";if(left<=0)finish();else if(!over)requestAnimationFrame(draw)})();</script>`,
  },
  code: {
    most: ({ tries }) => Number(tries) || 3,
    about: "Enter the right code or word: a lock, a password. Options: answer, tries, and hint. Gives if it opened, or the tries that were left.",
    html: `<h1 id="t"></h1><p id="hint"></p><output id="seen"></output><div id="keys"></div><p id="tries"></p>
<style>#seen{min-width:220px;min-height:60px;padding:12px 20px;border-radius:16px;background:var(--night);font-size:30px;letter-spacing:8px}#keys{display:grid;grid-template-columns:repeat(3,76px);gap:12px}#keys button{height:62px;padding:0;font-size:22px}input{width:min(340px,100%);padding:14px 18px;border:0;border-radius:16px;background:var(--night);color:var(--cream);font:inherit;font-size:22px;text-align:center}.wrong #seen,.wrong input{animation:s .3s;color:var(--coral)}@keyframes s{25%{transform:translateX(-8px)}75%{transform:translateX(8px)}}</style>
<script>${say({
      en: { code: "Enter the code", word: "Enter the password", left: "Tries left: " },
      pt: { code: "Digite o código", word: "Digite a senha", left: "Tentativas: " },
      es: { code: "Escribe el código", word: "Escribe la contraseña", left: "Intentos: " },
    })}
const $=(id)=>document.getElementById(id),answer=String(sora.options.answer??"1234"),number=/^\\d+$/.test(answer);let tries=Number(sora.options.tries)||3,typed="",over=false;
const plain=(text)=>text.trim().normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase();
const show=()=>{$("seen").textContent=typed.padEnd(answer.length,"·");$("tries").textContent=say.left+tries};
const enter=(text)=>{if(over)return;const right=plain(text)===plain(answer);if(!right)tries--;document.body.className="";void document.body.offsetWidth;if(!right)document.body.className="wrong";typed="";show();if(right)$("seen").textContent=answer;if(right||tries<=0){over=true;setTimeout(()=>sora.end(sora.wants==="number"?tries:right),800)}};
const key=(name)=>{if(over)return;if(name==="⌫")typed=typed.slice(0,-1);else if(typed.length<answer.length)typed+=name;show();if(typed.length===answer.length)setTimeout(()=>typed.length===answer.length&&enter(typed),180)};
$("t").textContent=number?say.code:say.word;$("hint").textContent=sora.options.hint??"";
if(number){for(const name of [..."123456789","⌫","0"]){const b=document.createElement("button");b.textContent=name;b.onclick=()=>key(name);$("keys").append(b)}addEventListener("keydown",(e)=>{if(/^\\d$/.test(e.key))key(e.key);if(e.key==="Backspace")key("⌫")})}
else{$("seen").remove();const form=document.createElement("form"),field=document.createElement("input");field.autocomplete="off";form.append(field);form.onsubmit=(e)=>{e.preventDefault();enter(field.value);field.value=""};$("keys").replaceWith(form);field.focus()}
if(number)show();else $("tries").textContent=say.left+tries;</script>`,
  },
};

/** Stands in for a game nobody made yet: the story goes on with the result the player picks. */
export function standInGame(story: Story, play: Play): string {
  const { game, value } = play;
  const safe = (text: string) => text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);
  const label = safe(story.values[value ?? ""]?.label ?? humanize(value ?? ""));
  const results = outcomes(story, play).map((one) => `<button onclick="sora.end(${safe(JSON.stringify(one))})">${label}: ${safe(String(one))}</button>`);
  return `<h1>${safe(humanize(game))}</h1><p style="max-width:460px">${safe(story.wanted?.[`games/${game}`] ?? "A game will go here.")}</p>${results.join("") || '<button onclick="sora.end()">Go on</button>'}`;
}
