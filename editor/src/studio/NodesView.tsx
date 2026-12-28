import { Plus, Wand2 } from "lucide-react";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import ReactFlow, {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlowProvider,
  useNodesInitialized,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from "reactflow";
import "reactflow/dist/style.css";
import type { Condition, Scene } from "@engine/lib/story/types";
import { backgroundUrl, nameOf, spriteUrl } from "./assets";
import { NODE_WIDTH } from "./layout";
import { connect, useStudio } from "./store";

interface SceneData {
  scene: Scene;
  first: boolean;
}

const NEXT = "next";
const choiceHandle = (index: number) => `choice-${index}`;
const choiceOf = (handle: string | null | undefined) => (handle?.startsWith("choice-") ? Number(handle.slice(7)) : undefined);

const SceneNode = memo(({ data: { scene, first }, selected }: NodeProps<SceneData>) => {
  const line = scene.lines[0];
  return (
    <div className={selected ? "node selected" : "node"} style={{ width: NODE_WIDTH }}>
      <Handle type="target" position={Position.Left} />
      <div className="node-picture" style={{ backgroundImage: `url(${backgroundUrl(scene.background) ?? ""})` }}>
        {scene.characters?.map((character) => (
          <img key={character.id} src={spriteUrl(character.id, character.emotion)} alt="" className={character.id === "cat" ? "small" : ""} draggable={false} />
        ))}
        {first && <span className="node-tag">Start</span>}
        {scene.chapter && <span className="node-tag chapter">{scene.chapter}</span>}
      </div>
      <div className="node-body">
        <strong>{scene.name}</strong>
        <p>{line ? (line.speaker ? `${nameOf(line.speaker)}: ` : "") + (line.text || "Empty line") : "Only decides where to go"}</p>
      </div>
      {scene.choices?.map((choice, index) => (
        <div className="node-choice" key={index}>
          {choice.text || "Empty choice"}
          <Handle type="source" id={choiceHandle(index)} position={Position.Right} />
        </div>
      ))}
      {scene.ending && <div className="node-ending">Ending: {scene.ending.title}</div>}
      {!scene.choices?.length && <Handle type="source" id={NEXT} position={Position.Right} style={{ top: 48 }} />}
    </div>
  );
});
SceneNode.displayName = "SceneNode";

const nodeTypes = { scene: SceneNode };

export function describe(condition: Condition): string {
  switch (condition.kind) {
    case "flag":
      return `${condition.flag.replaceAll("_", " ")}: ${condition.is ? "yes" : "no"}`;
    case "friendship":
      return `${nameOf(condition.character)} ≥ ${condition.atLeast}`;
    case "money":
      return `¥ ≥ ${condition.atLeast}`;
  }
}

function edgesOf(id: string, scene: Scene): Edge[] {
  const edge = (key: string, target: string, sourceHandle: string, extra: Partial<Edge> = {}): Edge => ({
    id: `${id}:${key}`,
    source: id,
    target,
    sourceHandle,
    markerEnd: { type: MarkerType.ArrowClosed, color: "#c3b6dc", width: 18, height: 18 },
    ...extra,
  });
  const later = (key: string, handle: string, event?: { lines: number; scene: string }) =>
    event ? [edge(key, event.scene, handle, { className: "later", label: `after ${event.lines} ${event.lines === 1 ? "line" : "lines"}`, deletable: false })] : [];

  const handle = scene.choices?.length ? choiceHandle(0) : NEXT;
  return [
    ...(scene.choices ?? []).flatMap((choice, index) => [
      ...(choice.to ? [edge(`choice-${index}`, choice.to, choiceHandle(index))] : []),
      ...later(`choice-${index}-later`, choiceHandle(index), choice.effects?.later),
    ]),
    ...(scene.choices?.length ? [] : scene.next ?? []).map((branch, index) =>
      edge(`next-${index}`, branch.to, NEXT, branch.if ? { label: describe(branch.if), className: "conditional" } : {})
    ),
    ...later("later", handle, scene.effects?.later),
  ];
}

export default function NodesView() {
  return (
    <ReactFlowProvider>
      <Graph />
    </ReactFlowProvider>
  );
}

function Graph() {
  const { story, project, selected, select, edit, addScene, removeScene, tidy } = useStudio();
  const [nodes, setNodes, onNodesChange] = useNodesState<SceneData>([]);
  const { fitView, project: toFlow, setViewport, getZoom } = useReactFlow();

  useEffect(() => {
    setNodes(
      Object.entries(story.scenes).map(
        ([id, scene]): Node<SceneData> => ({
          id,
          type: "scene",
          position: scene.position ?? { x: 0, y: 0 },
          data: { scene, first: id === story.start },
          selected: id === selected,
          deletable: id !== story.start,
        })
      )
    );
  }, [story, selected, setNodes]);

  const edges = useMemo(() => Object.entries(story.scenes).flatMap(([id, scene]) => edgesOf(id, scene)), [story]);

  // Opens near the start, close enough to read, instead of a whole story too small to see.
  // It waits for the nodes to have a size: before that the view does not move.
  const measured = useNodesInitialized();
  const framed = useRef<string>();
  useEffect(() => {
    const key = project?.path ?? "";
    if (!measured || framed.current === key) return;
    framed.current = key;
    const first = story.scenes[story.start]?.position;
    if (Object.keys(story.scenes).length <= 6) fitView({ padding: 0.25, maxZoom: 1 });
    else if (first) setViewport({ x: 40 - first.x * 0.75, y: 90 - first.y * 0.75, zoom: 0.75 });
  }, [measured, project?.path, story, fitView, setViewport]);

  const onConnect = useCallback(
    ({ source, target, sourceHandle }: Connection) => {
      if (source && target) edit((draft) => connect(draft.scenes[source], target, choiceOf(sourceHandle)));
    },
    [edit]
  );

  const onEdgesDelete = useCallback(
    (removed: Edge[]) =>
      edit((draft) => {
        for (const edge of removed) {
          const scene = draft.scenes[edge.source];
          const choice = choiceOf(edge.sourceHandle);
          if (!scene) continue;
          if (choice !== undefined && scene.choices?.[choice]) scene.choices[choice].to = "";
          else {
            const index = Number(edge.id.split("next-")[1]);
            scene.next = scene.next?.filter((_, position) => position !== index);
          }
        }
      }),
    [edit]
  );

  const addInView = () => {
    const box = document.querySelector(".canvas")?.getBoundingClientRect();
    addScene(undefined, box && toFlow({ x: box.width / 2 - (NODE_WIDTH / 2) * getZoom(), y: box.height / 2 - 100 }));
  };

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onNodeClick={(_, node) => select(node.id)}
      onNodeDragStop={(_, __, moved) =>
        edit((draft) => {
          for (const node of moved) {
            if (draft.scenes[node.id]) draft.scenes[node.id].position = { x: Math.round(node.position.x), y: Math.round(node.position.y) };
          }
        })
      }
      onNodesDelete={(removed) => removed.forEach((node) => removeScene(node.id))}
      onEdgesDelete={onEdgesDelete}
      onConnect={onConnect}
      deleteKeyCode={["Delete"]}
      nodeDragThreshold={4}
      minZoom={0.15}
      maxZoom={1.5}
      proOptions={{ hideAttribution: false }}
    >
      <Background gap={26} size={1.4} color="#3a2f61" />
      <Controls showInteractive={false} position="bottom-left" />
      <MiniMap pannable zoomable position="bottom-right" style={{ width: 140, height: 96 }} nodeColor={(node) => (node.selected ? "#ff9b73" : "#5a4a8f")} maskColor="rgba(23,18,43,.72)" />
      <div className="canvas-tools">
        <button className="button" onClick={addInView}>
          <Plus size={16} /> Add a scene
        </button>
        <button className="button" onClick={() => (tidy(), setTimeout(() => fitView({ padding: 0.1 }), 60))}>
          <Wand2 size={16} /> Tidy up
        </button>
      </div>
    </ReactFlow>
  );
}
