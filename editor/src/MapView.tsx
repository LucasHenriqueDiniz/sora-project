import { Plus } from "lucide-react";
import { memo, useEffect, useMemo, useRef } from "react";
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
  type Edge,
  type Node,
  type NodeProps,
} from "reactflow";
import { humanize, writeCondition } from "@core/script.ts";
import type { Scene, Step } from "@core/types.ts";
import { arrange, NODE_WIDTH } from "./layout";
import { frameAt, Picture } from "./Picture";
import { connect, useStudio } from "./store";

interface SceneData {
  scene: Scene;
  first: boolean;
  problem?: "error" | "warning";
}

const NEXT = "next";
const choiceHandle = (index: number) => `choice-${index}`;
const choiceOf = (handle: string | null | undefined) => (handle?.startsWith("choice-") ? Number(handle.slice(7)) : undefined);

const SceneNode = memo(({ data: { scene, first, problem }, selected }: NodeProps<SceneData>) => {
  const { frame, all } = frameAt(scene, 0);
  return (
    <div className={`node${selected ? " selected" : ""}${problem ? ` ${problem}` : ""}`} style={{ width: NODE_WIDTH }}>
      <Handle type="target" position={Position.Left} />
      <div className="node-picture">
        <Picture frame={frame} words={false} />
        {first && <span className="node-tag">Start</span>}
        {scene.chapter && <span className="node-tag chapter">{scene.chapter}</span>}
      </div>
      <div className="node-body">
        <strong>{scene.name}</strong>
        <p>{all.length ? `${all.length} ${all.length === 1 ? "line" : "lines"}` : "Only decides where to go"}</p>
      </div>
      {scene.choices?.map((choice, index) => (
        <div className="node-choice" key={index}>
          <span>{choice.text || "Empty choice"}</span>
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

function edgesOf(id: string, scene: Scene): Edge[] {
  const edge = (key: string, target: string, sourceHandle: string, extra: Partial<Edge> = {}): Edge => ({
    id: `${id}:${key}`,
    source: id,
    target,
    sourceHandle,
    markerEnd: { type: MarkerType.ArrowClosed, color: "#c3b6dc", width: 18, height: 18 },
    ...extra,
  });
  const later = (steps: Step[], handle: string) =>
    steps.flatMap((step, index) =>
      step.do === "later" ? [edge(`${handle}-later-${index}`, step.scene, handle, { className: "later", label: `after ${step.lines} ${step.lines === 1 ? "line" : "lines"}`, deletable: false })] : []
    );
  return [
    ...(scene.choices ?? []).flatMap((choice, index) => [...(choice.to ? [edge(`choice-${index}`, choice.to, choiceHandle(index))] : []), ...later(choice.steps, choiceHandle(index))]),
    ...(scene.go ?? []).map((go, index) => edge(`go-${index}`, go.to, NEXT, go.if ? { label: humanize(writeCondition(go.if)).toLowerCase(), className: "conditional" } : {})),
    ...later(scene.steps, scene.choices?.length ? choiceHandle(0) : NEXT),
  ];
}

/** Every scene and where it goes, placed by itself. */
export default function MapView() {
  return (
    <ReactFlowProvider>
      <Graph />
    </ReactFlowProvider>
  );
}

function Graph() {
  const { project, problems, path, scene: selected, select, edit, addScene, removeScene, play } = useStudio();
  const { story } = project;
  const [nodes, setNodes, onNodesChange] = useNodesState<SceneData>([]);
  const { fitView, setCenter, setViewport } = useReactFlow();
  const places = useMemo(() => arrange(story), [story]);

  useEffect(() => {
    const worst = (id: string) => (["error", "warning"] as const).find((level) => problems.some((problem) => problem.scene === id && problem.level === level));
    setNodes(
      Object.entries(story.scenes).map(
        ([id, scene]): Node<SceneData> => ({
          id,
          type: "scene",
          position: places[id],
          data: { scene, first: id === story.start, problem: worst(id) },
          selected: id === selected,
          deletable: id !== story.start,
          draggable: false,
        })
      )
    );
  }, [story, places, problems, selected, setNodes]);

  const edges = useMemo(() => Object.entries(story.scenes).flatMap(([id, scene]) => edgesOf(id, scene)), [story]);

  // Opens at the selected scene, close enough to read, instead of a whole story too small to see.
  // It waits for the nodes to have a size: before that the view does not move.
  const measured = useNodesInitialized();
  const framed = useRef<string>();
  useEffect(() => {
    if (!measured || framed.current === path) return;
    framed.current = path ?? "";
    const at = places[selected] ?? { x: 0, y: 0 };
    if (Object.keys(story.scenes).length <= 6) fitView({ padding: 0.25, maxZoom: 1 });
    else if (selected === story.start) {
      const height = document.querySelector(".canvas")?.clientHeight ?? 600;
      setViewport({ x: 40 - at.x * 0.8, y: height * 0.38 - at.y * 0.8, zoom: 0.8 });
    } else setCenter(at.x + NODE_WIDTH / 2, at.y + 100, { zoom: 0.8 });
  }, [measured, path, places, selected, story, fitView, setCenter, setViewport]);

  return (
    <div className="canvas">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onNodeClick={(_, node) => select(node.id)}
        onNodeDoubleClick={(_, node) => play({ scene: node.id, step: 0 })}
        zoomOnDoubleClick={false}
        onNodesDelete={(removed) => removed.forEach((node) => removeScene(node.id))}
        onEdgesDelete={(removed) =>
          edit((draft) => {
            for (const edge of removed) {
              const scene = draft.scenes[edge.source];
              const choice = choiceOf(edge.sourceHandle);
              if (!scene) continue;
              if (choice !== undefined && scene.choices?.[choice]) scene.choices[choice].to = "";
              else scene.go = scene.go?.filter((_, index) => index !== Number(edge.id.split(":go-")[1]));
            }
          })
        }
        onConnect={({ source, target, sourceHandle }) => source && target && edit((draft) => connect(draft.scenes[source], target, choiceOf(sourceHandle)))}
        deleteKeyCode={["Delete"]}
        minZoom={0.1}
        maxZoom={1.5}
      >
        <Background gap={26} size={1.4} color="#3a2f61" />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap pannable zoomable position="bottom-right" style={{ width: 170, height: 96 }} nodeColor={(node) => (node.selected ? "#ff9b73" : "#5a4a8f")} maskColor="rgba(23,18,43,.72)" />
        <div className="canvas-tools">
          <button className="button" onClick={() => addScene()}>
            <Plus size={16} /> Scene
          </button>
        </div>
      </ReactFlow>
    </div>
  );
}
