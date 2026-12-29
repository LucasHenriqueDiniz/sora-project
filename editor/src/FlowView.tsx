import { Plus, Search } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import ReactFlow, {
  Background,
  BaseEdge,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlowProvider,
  useReactFlow,
  useUpdateNodeInternals,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "reactflow";
import { setExit } from "@core/direct.ts";
import { CARD, layFlow, pathOf, portOf, type Arrow, type Card, type Row } from "@core/flow.ts";
import { bodyOf, drawCard, timelineColor } from "@core/pages.ts";
import { linkTo, nameOf, useDrawn } from "./art";
import { useStudio } from "./store";

interface CardData {
  card: Card;
  html: string;
  long: boolean;
  problem?: "error" | "warning";
  /** The scene stops here without an ending. */
  open: boolean;
}

/** Where the arrow of a scene that just goes on comes out. */
const NEXT = "next";

const CardNode = memo(function CardNode({ id, data: { card, html, long, problem, open }, selected }: NodeProps<CardData>) {
  const look = useUpdateNodeInternals();
  const ports = `${open} ${card.exits.map((exit) => `${exit.key}@${portOf(card, exit.key)}`)}`;
  // A way out may come or go without the card getting any taller.
  useEffect(() => {
    look(id);
  }, [look, id, ports]);
  return (
    <>
      <article className={["card", long && "long", selected && "selected", problem].filter(Boolean).join(" ")} style={{ height: card.height }} dangerouslySetInnerHTML={{ __html: html }} />
      {/* Anywhere on a card does to drop an arrow on it. */}
      <Handle type="target" className="whole" position={Position.Left} />
      {card.exits.map((exit) => (
        <Handle key={exit.key} type="source" id={exit.key} position={Position.Right} style={{ top: portOf(card, exit.key) }} title="Drag it to another scene" />
      ))}
      {open && (
        <Handle type="source" id={NEXT} className="open" position={Position.Right} style={{ top: CARD.picture / 2 }} title="Click for a new scene, or drag it to one">
          <Plus size={14} />
        </Handle>
      )}
    </>
  );
});

const TitleNode = memo(function TitleNode({ data }: NodeProps<Row & { color?: string }>) {
  return (
    <h2 className="flow-title">
      {data.timeline ?? data.chapter}
      {data.timeline && <small style={{ color: data.color }}>another time</small>}
    </h2>
  );
});

function ArrowEdge({ id, data, markerEnd, selected }: EdgeProps<Arrow>) {
  return (
    <g className={["arrow", data?.later && "later", selected && "selected"].filter(Boolean).join(" ")}>
      <BaseEdge id={id} path={pathOf(data!.points)} markerEnd={markerEnd} interactionWidth={18} />
    </g>
  );
}

const nodeTypes = { card: CardNode, title: TitleNode };
const edgeTypes = { arrow: ArrowEdge };

/** The whole story in sight: each scene is a card with its pictures, and each chapter or timeline a band of them. */
export default function FlowView() {
  return (
    <ReactFlowProvider>
      <Canvas />
    </ReactFlowProvider>
  );
}

function Canvas() {
  const { problems, path, scene: selected, words, select, edit, addScene, removeScene, setView } = useStudio();
  const project = useDrawn();
  const { story } = project;
  const { setViewport, getViewport, setCenter, viewportInitialized } = useReactFlow();
  const room = useRef<HTMLDivElement>(null);
  const columns = useColumns(room);
  const flow = useMemo(() => layFlow(story, (scene) => bodyOf(scene, words), columns ?? 4), [story, words, columns]);

  // A long story has hundreds of these. Picking a card does not draw them again.
  const drawn = useMemo(() => new Map(Object.values(flow.cards).map((card) => [card.id, drawCard(project, card, linkTo, words)])), [flow, project, words]);
  const nodes = useMemo((): Node[] => {
    const worst = new Map<string, "error" | "warning">();
    for (const { scene, level } of problems) if (scene && worst.get(scene) !== "error") worst.set(scene, level);
    return [
      ...flow.rows.flatMap((row, index): Node[] =>
        row.chapter || row.timeline
          ? [{ id: `row:${index}`, type: "title", position: { x: 0, y: row.y }, width: row.width, height: CARD.title, data: { ...row, color: timelineColor(story, row.timeline) }, selectable: false, draggable: false, connectable: false, deletable: false }]
          : []
      ),
      ...Object.values(flow.cards).map((card): Node<CardData> => {
        const scene = story.scenes[card.id];
        return {
          id: card.id,
          type: "card",
          position: { x: card.x, y: card.y },
          // It is known before anyone measures it, so nothing blinks.
          width: CARD.width,
          height: card.height,
          data: { card, html: drawn.get(card.id) ?? "", long: words, problem: worst.get(card.id), open: !scene.ending && !scene.choices?.length && !scene.go?.some((go) => !go.if) },
          selected: card.id === selected,
          deletable: card.id !== story.start,
          draggable: false,
        };
      }),
    ];
  }, [flow, drawn, story, problems, selected, words]);

  const [picked, setPicked] = useState<string>();
  const edges = useMemo(
    () =>
      flow.arrows.map(
        (arrow): Edge<Arrow> => ({
          id: `${arrow.from}:${arrow.key}`,
          type: "arrow",
          source: arrow.from,
          sourceHandle: arrow.key,
          target: arrow.to,
          data: arrow,
          selected: picked === `${arrow.from}:${arrow.key}`,
          markerEnd: { type: MarkerType.ArrowClosed, color: "#9d8fd0", width: 18, height: 18 },
        })
      ),
    [flow, picked]
  );

  const goTo = useCallback(
    (id: string, gently = true) => {
      const card = flow.cards[id];
      if (card) setCenter(card.x + CARD.width / 2, card.y + Math.min(card.height, 420) / 2, { zoom: Math.max(0.7, getViewport().zoom), duration: gently ? 350 : 0 });
    },
    [flow, setCenter, getViewport]
  );

  /** Shows the page from one height down, as wide as it fits. */
  const goDown = useCallback(
    (y: number, duration = 0) => {
      const width = room.current?.clientWidth ?? 0;
      const zoom = Math.max(0.5, Math.min(1, (width - 60) / flow.width));
      setViewport({ x: Math.max(30, (width - flow.width * zoom) / 2), y: 78 - y * zoom, zoom }, { duration });
      return zoom;
    },
    [flow, setViewport]
  );

  // Opens at the start, and from there it scrolls down like a page. Cards that change size take the view along.
  const shown = useRef<string>();
  useEffect(() => {
    const now = `${words} ${path}`;
    if (!room.current || !columns || !viewportInitialized || shown.current === now) return;
    shown.current = now;
    const zoom = goDown(0);
    if (flow.cards[selected]?.y * zoom > room.current.clientHeight * 0.6) goTo(selected, false);
  }, [flow, words, columns, viewportInitialized, path, selected, goDown, goTo]);

  /** The pictures of a card are inside it as they are, so it is the click that says which one it was. */
  const onCard = (event: ReactMouseEvent, id: string) => {
    const target = event.target as HTMLElement;
    const way = target.closest<HTMLElement>("[data-to]");
    if (way) {
      const to = way.dataset.to!;
      if (story.scenes[to]) return select(to), goTo(to);
      return addScene({ scene: id, exit: way.closest<HTMLElement>("[data-exit]")?.dataset.exit, called: to });
    }
    const step = target.closest<HTMLElement>("[data-step]")?.dataset.step;
    select(id, step !== undefined ? Number(step) : target.closest("li, .ending") ? story.scenes[id].steps.length : 0);
  };

  const leaving = useRef<{ scene: string; exit?: string } | null>(null);
  const [connecting, setConnecting] = useState(false);

  return (
    <div className={connecting ? "canvas connecting" : "canvas"} ref={room}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodeClick={(event, node) => {
          setPicked(undefined);
          if (node.type === "card") onCard(event, node.id);
        }}
        onNodeDoubleClick={(event, node) => {
          if (node.type !== "card" || (event.target as HTMLElement).closest("[data-to]")) return;
          onCard(event, node.id);
          setView("stage");
        }}
        onEdgeClick={(_, edge) => setPicked(edge.id)}
        onPaneClick={() => setPicked(undefined)}
        zoomOnDoubleClick={false}
        onNodesDelete={(removed) => !picked && removed.forEach((node) => removeScene(node.id))}
        onEdgesDelete={(removed) => {
          // Taking a scene away takes its arrows along by itself.
          const edge = removed.find((one) => one.id === picked);
          if (edge) edit((draft) => setExit(draft.scenes[edge.source], "", edge.sourceHandle ?? ""));
          setPicked(undefined);
        }}
        onConnectStart={(_, { nodeId, handleId }) => {
          leaving.current = nodeId ? { scene: nodeId, exit: handleId === NEXT ? undefined : handleId ?? undefined } : null;
          setConnecting(true);
        }}
        onConnect={({ source, target, sourceHandle }) => {
          leaving.current = null;
          if (source && target) edit((draft) => setExit(draft.scenes[source], target, sourceHandle === NEXT ? "" : sourceHandle ?? ""));
        }}
        onConnectEnd={(event) => {
          setConnecting(false);
          const from = leaving.current;
          leaving.current = null;
          const target = event.target as HTMLElement;
          // Letting go over nothing, or on the button itself, asks for a new scene.
          if (from && (target.closest(".open") || target.classList.contains("react-flow__pane"))) addScene(from);
        }}
        connectOnClick={false}
        deleteKeyCode={["Delete"]}
        panOnScroll
        minZoom={0.08}
        maxZoom={1.6}
        translateExtent={[
          [-600, -500],
          [flow.width + 900, flow.height + 700],
        ]}
        onlyRenderVisibleElements={nodes.length > 60}
        proOptions={{ hideAttribution: false }}
      >
        <Background gap={26} size={1.4} color="#3a2f61" />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap pannable zoomable position="bottom-right" style={{ width: 150, height: 130 }} nodeColor={(node) => (node.type === "title" ? "transparent" : node.selected ? "#ff9b73" : "#5a4a8f")} maskColor="rgba(23,18,43,.72)" />
      </ReactFlow>
      <Tools onGo={goTo} onRow={(y) => goDown(y, 350)} rows={flow.rows} />
    </div>
  );
}

/** How many cards fit side by side at a size that can be read. */
function useColumns(room: React.RefObject<HTMLElement>) {
  const [columns, setColumns] = useState<number>();
  useEffect(() => {
    if (!room.current) return;
    const watch = new ResizeObserver(([{ contentRect }]) => contentRect.width && setColumns(Math.max(2, Math.floor((contentRect.width / 0.8 - 40 + CARD.gapX) / (CARD.width + CARD.gapX)))));
    watch.observe(room.current);
    return () => watch.disconnect();
  }, [room]);
  return columns;
}

function Tools({ onGo, onRow, rows }: { onGo: (scene: string) => void; onRow: (y: number) => void; rows: Row[] }) {
  const { project, words, setWords, addScene } = useStudio();
  const named = rows.flatMap((row, index) => (row.chapter || row.timeline ? [{ index, name: row.timeline ?? row.chapter!, y: row.y }] : []));
  return (
    <div className="canvas-tools">
      <button className="button" onClick={() => addScene()}>
        <Plus size={16} /> Scene
      </button>
      <div className="switch" role="radiogroup" aria-label="What the cards show">
        <button role="radio" aria-checked={!words} onClick={() => setWords(false)}>
          Pictures
        </button>
        <button role="radio" aria-checked={words} onClick={() => setWords(true)}>
          Every line
        </button>
      </div>
      {named.length > 1 && (
        <select aria-label="Go to a chapter" value="" onChange={(event) => onRow(Number(event.target.value))}>
          <option value="">Go to a chapter</option>
          {named.map(({ index, name, y }) => (
            <option key={index} value={y}>
              {name}
            </option>
          ))}
        </select>
      )}
      <Find onGo={onGo} key={project.story.title} />
    </div>
  );
}

const MANY = 40;
/** So that `cafe` finds "Café". */
const fold = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Looks for words in everything that is said, and in the names of the scenes. */
function Find({ onGo }: { onGo: (scene: string) => void }) {
  const { project, select } = useStudio();
  const [asked, setAsked] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const words = fold(asked.trim());
  const found = useMemo(() => {
    if (words.length < 2) return [];
    return Object.entries(project.story.scenes).flatMap(([id, scene]) => {
      const lines: { step: number; who?: string; text: string }[] = [
        { step: 0, text: scene.name },
        ...scene.steps.flatMap((step, index) => (step.do === "say" || step.do === "ask" || step.do === "notice" || step.do === "note" ? [{ step: index, who: step.do === "say" ? step.who : undefined, text: step.text }] : [])),
        ...(scene.choices ?? []).map((choice) => ({ step: scene.steps.length, text: choice.text })),
        ...(scene.ending ? [{ step: scene.steps.length, text: `${scene.ending.title} ${scene.ending.text ?? ""}` }] : []),
      ];
      return lines.filter(({ who, text }) => fold(`${who ? `${nameOf(who)}: ` : ""}${text}`).includes(words)).map((line) => ({ id, name: scene.name, ...line }));
    });
  }, [project, words]);

  const go = (index: number) => {
    const one = found[index];
    if (!one) return;
    select(one.id, one.step);
    onGo(one.id);
    setAt(index);
    // The list would cover the card it found.
    setOpen(false);
  };

  return (
    <div className="find" onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setOpen(false)}>
      <label className="search">
        <Search size={15} />
        <input
          aria-label="Search the story"
          placeholder="Search the story"
          value={asked}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => (setAsked(event.target.value), setAt(-1), setOpen(true))}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (event.key === "Enter") go((at + 1) % (found.length || 1));
          }}
        />
        {words.length > 1 && (
          <span className="hint" title="Enter goes to the next one">
            {at < 0 ? found.length : `${at + 1} of ${found.length}`}
          </span>
        )}
      </label>
      {open && words.length > 1 && (
        <ul>
          {found.slice(0, MANY).map(({ name, who, text }, index) => (
            <li key={index}>
              <button aria-current={index === at} onClick={() => go(index)}>
                <small>{name}</small>
                {who && <b>{nameOf(who)} </b>}
                {text}
              </button>
            </li>
          ))}
          {!found.length && <li className="hint">Nothing in the story says that.</li>}
          {found.length > MANY && <li className="hint">And {found.length - MANY} more.</li>}
        </ul>
      )}
    </div>
  );
}
