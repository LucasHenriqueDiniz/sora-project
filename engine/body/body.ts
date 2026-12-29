import { VRMExpressionPresetName, VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";
import { AmbientLight, Box3, DirectionalLight, Object3D, PerspectiveCamera, Scene, WebGLRenderer } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MOODS, moodOf } from "../../core/moods.ts";

/**
 * Someone in 3D, from a VRM file: what VRoid Studio exports. The story says a feeling, and
 * the face, the head and the arms follow. It is built apart from the engine, because it is
 * bigger than all the rest and few stories need it: npm run build:body.
 */

export interface Body {
  enter: (room: HTMLElement) => void;
  leave: () => void;
  set: (state: { face?: string; talking: boolean }) => void;
  /** A still of a feeling, as a PNG with nothing behind. */
  photograph: (face: string | undefined, part?: "talk" | "blink") => string;
}
export type OpenBody = (address: string) => Promise<Body>;

/** How the body holds itself, in radians: the head and the back forward, the head to the side, the arms away from the body. */
interface Pose {
  nod?: number;
  tilt?: number;
  lean?: number;
  arms?: number;
  /** Hands up, as in a surprise. From 0 to 1. */
  raise?: number;
}
const POSES: Record<string, Pose> = {
  happy: { tilt: 0.1, nod: -0.04 },
  laughing: { nod: -0.16, lean: -0.06, arms: 0.12 },
  excited: { nod: -0.1, raise: 0.5 },
  love: { tilt: 0.16, nod: 0.05 },
  shy: { nod: 0.24, tilt: 0.12, arms: -0.05 },
  smug: { nod: -0.12, tilt: -0.1 },
  sad: { nod: 0.3, lean: 0.07 },
  crying: { nod: 0.36, lean: 0.12 },
  worried: { nod: 0.14, tilt: -0.08 },
  scared: { lean: -0.12, nod: 0.08, raise: 0.55 },
  surprised: { lean: -0.08, nod: -0.06, raise: 0.35 },
  angry: { lean: 0.1, nod: 0.1, arms: 0.18 },
  confused: { tilt: 0.24 },
  thinking: { tilt: 0.14, nod: -0.12 },
  bored: { nod: 0.1, tilt: -0.14, lean: 0.05 },
  sleepy: { nod: 0.34, tilt: 0.1 },
  pain: { lean: 0.2, nod: 0.2, arms: -0.08 },
};
const FACES = ["happy", "angry", "sad", "relaxed", "surprised"] as const;

/** Where the frame starts and ends, as a share of the height: from the thighs to just over the head. */
const FRAME = { from: 0.4, to: 1.05 };
const SIZE = { width: 820, height: 1300 };

const open: OpenBody = async (address) => {
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.loadAsync(address);
  const vrm = gltf.userData.vrm as VRM | undefined;
  if (!vrm) throw new Error("This is not a VRM model.");
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  // The first version of the format looks the other way.
  VRMUtils.rotateVRM0(vrm);
  const first = vrm.meta.metaVersion === "0";
  vrm.scene.traverse((one) => (one.frustumCulled = false));

  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0, 0);
  const canvas = renderer.domElement;
  Object.assign(canvas.style, { width: "100%", height: "100%", display: "block" });
  const scene = new Scene();
  const sun = new DirectionalLight(0xffffff, 1.9);
  sun.position.set(0.6, 1.4, 2);
  scene.add(vrm.scene, sun, new AmbientLight(0xffffff, 1.3));

  const tall = new Box3().setFromObject(vrm.scene).max.y;
  const camera = new PerspectiveCamera(18, SIZE.width / SIZE.height, 0.1, 40);
  const seen = tall * (FRAME.to - FRAME.from);
  camera.position.set(0, tall * ((FRAME.from + FRAME.to) / 2), seen / 2 / Math.tan((camera.fov * Math.PI) / 360));
  const eyes = new Object3D();
  eyes.position.set(0, tall * 0.9, camera.position.z);
  scene.add(eyes);
  if (vrm.lookAt) vrm.lookAt.target = eyes;

  const bone = (name: Parameters<typeof vrm.humanoid.getNormalizedBoneNode>[0]) => vrm.humanoid.getNormalizedBoneNode(name);
  const [head, spine, chest] = [bone("head"), bone("spine"), bone("chest")];
  const [leftArm, rightArm, leftElbow, rightElbow] = [bone("leftUpperArm"), bone("rightUpperArm"), bone("leftLowerArm"), bone("rightLowerArm")];
  const down = first ? 1 : -1;

  let state: { face?: string; talking: boolean } = { talking: false };
  const face: Record<string, number> = {};
  const pose = { nod: 0, tilt: 0, lean: 0, arms: 0, raise: 0 };
  let mouth = 0;
  let blink = 0;
  let nextBlink = 2;
  let time = 0;

  /** Moves everything a little closer to where it should be. `all` goes there at once. */
  const move = (seconds: number, all = false) => {
    time += seconds;
    const mood = moodOf(state.face) ?? "neutral";
    const near = (now: number, goal: number, speed: number) => (all ? goal : now + (goal - now) * Math.min(1, seconds * speed));
    for (const name of FACES) {
      face[name] = near(face[name] ?? 0, MOODS[mood].face[name] ?? 0, 7);
      vrm.expressionManager?.setValue(name, face[name]);
    }
    // A face the model has under the very name of the script.
    for (const name of vrm.expressionManager?.customExpressionMap ? Object.keys(vrm.expressionManager.customExpressionMap) : []) {
      vrm.expressionManager!.setValue(name, name.toLowerCase() === state.face?.toLowerCase() ? 1 : 0);
    }
    for (const part of Object.keys(pose) as (keyof Pose)[]) pose[part] = near(pose[part], POSES[mood]?.[part] ?? 0, 5);

    if (!all) {
      nextBlink -= seconds;
      if (nextBlink < -0.14) nextBlink = 1.8 + Math.random() * 3.6;
      blink = nextBlink < 0 ? Math.sin((-nextBlink / 0.14) * Math.PI) : 0;
      mouth = near(mouth, state.talking ? 0.25 + 0.55 * Math.abs(Math.sin(time * 11) * Math.sin(time * 5.3)) : 0, 18);
    }
    // Eyes that already smile would close twice.
    vrm.expressionManager?.setValue(VRMExpressionPresetName.Blink, blink * (1 - Math.min(1, face.happy + face.relaxed)));
    vrm.expressionManager?.setValue(VRMExpressionPresetName.Aa, mouth);

    const breath = Math.sin(time * 1.5);
    const sway = Math.sin(time * 0.55);
    const turn = (part: Object3D | null, x: number, y: number, z: number) => part?.rotation.set(x * -down, y, z);
    turn(spine, pose.lean + breath * 0.008, sway * 0.015, sway * 0.008);
    turn(chest, breath * 0.014, 0, 0);
    turn(head, pose.nod + Math.sin(time * 0.8) * 0.014, sway * 0.05, pose.tilt + sway * 0.012);
    const arm = 1.38 - pose.arms - breath * 0.01;
    leftArm?.rotation.set(pose.raise * 0.5 * down, 0, arm * down);
    rightArm?.rotation.set(pose.raise * 0.5 * down, 0, -arm * down);
    leftElbow?.rotation.set(0, (0.18 + pose.raise * 2) * down, 0);
    rightElbow?.rotation.set(0, -(0.18 + pose.raise * 2) * down, 0);
    vrm.update(seconds);
  };

  const fit = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    // The engine draws everything bigger on a big screen, and that has to be as sharp.
    const drawn = canvas.getBoundingClientRect().height / height || 1;
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio * Math.max(1, drawn)));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const size = new ResizeObserver(fit);

  let running = 0;
  let last = 0;
  const draw = (now: number) => {
    running = requestAnimationFrame(draw);
    // Thirty pictures a second are plenty, and take half of the battery.
    if (now - last < 30) return;
    move(Math.min(0.1, (now - last) / 1000));
    last = now;
    renderer.render(scene, camera);
  };

  // Hair and clothes settle before anyone sees them.
  move(0, true);
  for (let step = 0; step < 30; step++) vrm.update(1 / 30);

  return {
    enter: (room) => {
      room.append(canvas);
      fit();
      size.observe(canvas);
      cancelAnimationFrame(running);
      last = performance.now();
      renderer.render(scene, camera);
      running = requestAnimationFrame(draw);
    },
    leave: () => {
      cancelAnimationFrame(running);
      size.disconnect();
      canvas.remove();
    },
    set: (next) => void (state = next),
    photograph: (name, part) => {
      const before = state;
      state = { face: name, talking: false };
      mouth = part === "talk" ? 0.75 : 0;
      blink = part === "blink" ? 1 : 0;
      move(0, true);
      for (let step = 0; step < 20; step++) vrm.update(1 / 30);
      renderer.setPixelRatio(1);
      renderer.setSize(SIZE.width, SIZE.height, false);
      camera.aspect = SIZE.width / SIZE.height;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const picture = canvas.toDataURL("image/png");
      state = before;
      mouth = blink = 0;
      fit();
      return picture;
    },
  };
};

(window as unknown as { soraBody: OpenBody }).soraBody = open;
