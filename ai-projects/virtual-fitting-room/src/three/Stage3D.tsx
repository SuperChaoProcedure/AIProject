import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { DEFAULT_MODEL } from '../data/models';
import { getGarment } from '../data/garments';
import type { FittingPhase } from '../state/fittingMachine';
import type { PersonDetection, PersonImage } from '../types';
import { FITTING_ANIM_SPECS, sampleFitting, sampleReturn } from './animation';
import { CameraRig } from './CameraRig';
import { GarmentInstance } from './GarmentInstance';
import { loadGlb } from './glb';
import {
  computePersonStageLayout,
  MANNEQUIN_GARMENT_TRANSFORM,
  MODEL_HEIGHT,
  type PersonStageLayout,
} from './layout';
import type {
  CameraView,
  FitStartTransform,
  GarmentTransformState,
  InteractionState,
  ModelRig,
  StageApi,
} from './interaction';
import type { PerfProfile } from './perf';

export interface Stage3DProps {
  phase: FittingPhase;
  dragGarmentId: string | null;
  wornGarmentId: string | null;
  fittingToken: number;
  showBefore: boolean;
  person: { image: PersonImage; detection: PersonDetection } | null;
  interactionRef: MutableRefObject<InteractionState>;
  fitStartRef: MutableRefObject<FitStartTransform | null>;
  apiRef: MutableRefObject<StageApi | null>;
  perf: PerfProfile;
  webglOk: boolean;
  retryKey: number;
  garmentReloadKeys: Record<string, number>;
  onModelProgress: (progress: number) => void;
  onModelReady: () => void;
  onModelError: (message: string) => void;
  onGarmentError: (garmentId: string, message: string) => void;
  onFittingDone: (token: number) => void;
  onZoneChange: (near: boolean) => void;
  onStageGarmentPick: (garmentId: string, clientX: number, clientY: number) => void;
}

type ModelAsset =
  | { status: 'loading'; gltf: null; error: null }
  | { status: 'ready'; gltf: Awaited<ReturnType<typeof loadGlb>>; error: null }
  | { status: 'error'; gltf: null; error: string };

/* ------------------------------------------------------------------ */
/*  工具 hooks                                                         */
/* ------------------------------------------------------------------ */

function usePhotoTexture(url: string | null): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }
    let alive = true;
    const loader = new THREE.TextureLoader();
    loader.load(
      url,
      (tex) => {
        if (!alive) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        setTexture(tex);
      },
      undefined,
      () => {
        if (alive) setTexture(null);
      },
    );
    return () => {
      alive = false;
    };
  }, [url]);
  useEffect(
    () => () => {
      texture?.dispose();
    },
    [texture],
  );
  return texture;
}

/* ------------------------------------------------------------------ */
/*  灯光 / 场景布景                                                     */
/* ------------------------------------------------------------------ */

function Lighting({ shadows }: { shadows: boolean }) {
  return (
    <>
      <hemisphereLight args={['#fff7ea', '#a8957c', 0.85]} />
      <directionalLight
        position={[-2.6, 4.4, 3.6]}
        intensity={2.1}
        color="#fff2df"
        castShadow={shadows}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-near={0.5}
        shadow-camera-far={10}
        shadow-camera-left={-1.5}
        shadow-camera-right={1.5}
        shadow-camera-top={2.4}
        shadow-camera-bottom={-0.3}
        shadow-bias={-0.0008}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[3.4, 2.6, 2.4]} intensity={0.65} color="#e6efff" />
      <directionalLight position={[0.6, 3.4, -3.4]} intensity={1.25} color="#ffdcb5" />
      <pointLight position={[0, 1.6, 2.4]} intensity={2.2} distance={7} decay={2} color="#fff1dc" />
    </>
  );
}

function StageSet({ interactionRef }: { interactionRef: MutableRefObject<InteractionState> }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const archGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-0.8, 0);
    shape.lineTo(-0.8, 1.5);
    shape.absarc(0, 1.5, 0.8, Math.PI, 0, true);
    shape.lineTo(0.8, 0);
    shape.closePath();
    return new THREE.ShapeGeometry(shape, 48);
  }, []);
  useEffect(() => () => archGeometry.dispose(), [archGeometry]);

  useFrame((state) => {
    const active = interactionRef.current.pointer.active;
    const near = active && interactionRef.current.near;
    const t = state.clock.elapsedTime;
    const mat = ringMatRef.current;
    if (mat) mat.opacity = THREE.MathUtils.lerp(mat.opacity, near ? 0.9 : 0, 0.16);
    if (ringRef.current) ringRef.current.scale.setScalar(near ? 1 + Math.sin(t * 5.2) * 0.035 : 1);
  });

  return (
    <group>
      {/* 背景拱门 */}
      <mesh geometry={archGeometry} position={[0, -0.015, -0.95]}>
        <meshStandardMaterial color="#d8cdba" roughness={0.96} metalness={0} />
      </mesh>
      {/* 地面（略低于展台，避免共面 z-fighting） */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, 0]} receiveShadow>
        <circleGeometry args={[8, 64]} />
        <meshStandardMaterial color="#cfc4b2" roughness={0.96} metalness={0} />
      </mesh>
      {/* 圆形展台 */}
      <mesh position={[0, -0.035, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[1.02, 1.06, 0.08, 72]} />
        <meshStandardMaterial color="#ece5d8" roughness={0.86} metalness={0} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.006, 0]}>
        <ringGeometry args={[1.04, 1.065, 72]} />
        <meshBasicMaterial color="#c3b7a3" />
      </mesh>
      {/* 落点提示环：指针把衣服拖到模特身上时亮起 */}
      <mesh ref={ringRef} rotation-x={-Math.PI / 2} position={[0, 0.008, 0]}>
        <ringGeometry args={[0.66, 0.76, 72]} />
        <meshBasicMaterial ref={ringMatRef} color="#c4472b" transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}

function PersonStandee({ layout, texture }: { layout: PersonStageLayout; texture: THREE.Texture | null }) {
  const { plane } = layout;
  return (
    <group>
      {/* 立牌背板 */}
      <mesh position={[0, plane.centerY, -0.045]} castShadow receiveShadow>
        <boxGeometry args={[plane.width + 0.1, plane.height + 0.1, 0.06]} />
        <meshStandardMaterial color="#f7f2e8" roughness={0.86} />
      </mesh>
      {/* 真人照片纹理（3D 场景中的立牌 / billboard）；贴图就绪前后用不同 key 重建材质，确保 shader 带 USE_MAP */}
      <mesh position={[0, plane.centerY, 0.0]}>
        <planeGeometry args={[plane.width, plane.height]} />
        {texture ? (
          <meshBasicMaterial key="photo" map={texture} color="#ffffff" toneMapped={false} />
        ) : (
          <meshBasicMaterial key="placeholder" color="#d9cfc0" />
        )}
      </mesh>
      {/* 底座 */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <cylinderGeometry
          args={[
            Math.min(0.9, Math.max(0.5, plane.width * 0.55)),
            Math.min(0.95, Math.max(0.55, plane.width * 0.6)),
            0.06,
            40,
          ]}
        />
        <meshStandardMaterial color="#efe9dd" roughness={0.86} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  上身 / 手持 / 穿衣动画 控制器                                        */
/* ------------------------------------------------------------------ */

function WornGarment({
  garmentId,
  rig,
  transform,
  phase,
  showBefore,
  lowPerf,
  clothIntensity,
  reloadKey,
  onPick,
  onError,
}: {
  garmentId: string;
  rig: ModelRig;
  transform: GarmentTransformState;
  phase: FittingPhase;
  showBefore: boolean;
  lowPerf: boolean;
  clothIntensity: number;
  reloadKey: number;
  onPick: (clientX: number, clientY: number) => void;
  onError: (message: string) => void;
}) {
  const tfRef = useRef<GarmentTransformState>({
    position: new THREE.Vector3(),
    rotation: new THREE.Euler(),
    scale: new THREE.Vector3(1, 1, 1),
    opacity: 1,
  });
  const impulseRef = useRef<[number, number, number]>([0, 0, 0]);
  useFrame((state) => {
    const tf = tfRef.current;
    tf.position.copy(transform.position);
    tf.rotation.copy(transform.rotation);
    tf.scale.copy(transform.scale);
    tf.opacity = 1;
    const t = state.clock.elapsedTime;
    impulseRef.current = [Math.sin(t * 1.3) * 0.22, 0, Math.cos(t * 1.05) * 0.16];
  });
  return (
    <GarmentInstance
      garmentId={garmentId}
      rig={rig}
      transformRef={tfRef}
      impulseRef={impulseRef}
      clothEnabled={!showBefore}
      clothIntensity={clothIntensity}
      lowPerf={lowPerf}
      reloadKey={reloadKey}
      pickable={phase === 'worn' && !showBefore}
      onPick={onPick}
      onError={onError}
    />
  );
}

interface ReturningAnim {
  id: string;
  from: { center: THREE.Vector3; rot: THREE.Euler; scale: number };
  toCenter: THREE.Vector3;
  toRot: THREE.Euler;
  toScale: number;
  t: number;
}

/**
 * 手持 / 回位控制器：
 * - 拖拽阶段：每帧把指针转成 NDC，用 Raycaster 与 z=1.15 的拖拽平面求交，让 3D 衣服跟随指针（弹簧阻尼）；
 *   同时用同一束射线检测落点代理，进入模特区域时把衣服磁吸到预穿位置并回写 interactionRef.near；
 * - 拖拽落空：播放 320ms 的回位动画（飞回衣柜卡片方向 / 飞回模特身上）。
 */
function HeldController({
  heldId,
  rig,
  phase,
  dragGarmentId,
  wornTransform,
  interactionRef,
  dropProxyRef,
  lowPerf,
  clothIntensity,
  reloadKeys,
  onZoneChange,
  onReturning,
  onGarmentError,
}: {
  heldId: string | null;
  rig: ModelRig | null;
  phase: FittingPhase;
  dragGarmentId: string | null;
  wornTransform: GarmentTransformState;
  interactionRef: MutableRefObject<InteractionState>;
  dropProxyRef: MutableRefObject<THREE.Mesh | null>;
  lowPerf: boolean;
  clothIntensity: number;
  reloadKeys: Record<string, number>;
  onZoneChange: (near: boolean) => void;
  onReturning: (active: boolean) => void;
  onGarmentError: (garmentId: string, message: string) => void;
}) {
  const { camera, gl } = useThree();
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -1.15), []);
  const [returningId, setReturningId] = useState<string | null>(null);
  const transformRef = useRef<GarmentTransformState>({
    position: new THREE.Vector3(0, 0.1, 1.15),
    rotation: new THREE.Euler(),
    scale: new THREE.Vector3(0.8, 0.8, 0.8),
    opacity: 1,
  });
  const impulseRef = useRef<[number, number, number]>([0, 0, 0]);
  const sim = useRef({
    center: new THREE.Vector3(0, 1.0, 1.15),
    vel: new THREE.Vector3(),
    rot: new THREE.Euler(),
    scale: 0.8,
    opacity: 1,
    init: false,
    near: false,
    returning: null as ReturningAnim | null,
  });
  const scratch = useMemo(
    () => ({
      ndc: new THREE.Vector2(),
      hit: new THREE.Vector3(),
      targetCenter: new THREE.Vector3(),
      targetRot: new THREE.Euler(),
      offset: new THREE.Vector3(),
      tmpCenter: new THREE.Vector3(),
      tmpRot: new THREE.Euler(),
    }),
    [],
  );
  const prevRef = useRef<{ phase: FittingPhase; dragGarmentId: string | null }>({ phase, dragGarmentId });
  const onReturningRef = useRef(onReturning);
  onReturningRef.current = onReturning;

  /* 拖拽结束但未进入试穿 → 启动回位动画 */
  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = { phase, dragGarmentId };
    const s = sim.current;
    if (heldId) {
      const wasDragging = prev.phase === 'dragging' || prev.phase === 'near-model';
      if (!wasDragging || prev.dragGarmentId !== heldId) {
        s.returning = null;
        setReturningId(null);
        s.init = false;
        s.near = false;
        s.vel.set(0, 0, 0);
        onReturningRef.current(false);
      }
      return;
    }
    const wasDragging = prev.phase === 'dragging' || prev.phase === 'near-model';
    if (wasDragging && prev.dragGarmentId && phase !== 'fitting') {
      const held = interactionRef.current.held;
      if (held) {
        const rot = new THREE.Euler(held.rotation[0], held.rotation[1], held.rotation[2]);
        const offset = new THREE.Vector3(0, 1.0 * held.scale, 0).applyEuler(rot);
        const fromCenter = new THREE.Vector3(held.position[0], held.position[1], held.position[2]).add(offset);
        const source = interactionRef.current.dragSource ?? 'wardrobe';
        const toCenter = new THREE.Vector3();
        const toRot = new THREE.Euler();
        let toScale = wornTransform.scale.x;
        if (source === 'stage') {
          toCenter.set(wornTransform.position.x, wornTransform.position.y, wornTransform.position.z);
          toCenter.y += 1.0 * wornTransform.scale.y;
          toRot.copy(wornTransform.rotation);
          toScale = wornTransform.scale.x;
        } else {
          const origin = interactionRef.current.dragOrigin;
          const ndc = new THREE.Vector2(origin?.ndcX ?? 1, origin?.ndcY ?? 0.2);
          raycaster.setFromCamera(ndc, camera);
          const hit = new THREE.Vector3();
          if (!raycaster.ray.intersectPlane(plane, hit)) hit.set(1.3, 1.2, 1.15);
          toCenter.copy(hit);
          toRot.set(0, 0, 0.14);
          toScale = origin?.scale ?? 0.3;
        }
        s.returning = {
          id: prev.dragGarmentId,
          from: { center: fromCenter, rot, scale: held.scale },
          toCenter,
          toRot,
          toScale,
          t: 0,
        };
        setReturningId(prev.dragGarmentId);
        onReturningRef.current(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, dragGarmentId, heldId]);

  useFrame((state, delta) => {
    const s = sim.current;
    const dt = Math.min(0.033, Math.max(0.004, delta));
    const tf = transformRef.current;
    const inter = interactionRef.current;

    if (heldId) {
      // 1) 指针 → NDC → 射线 → 拖拽平面
      const rect = gl.domElement.getBoundingClientRect();
      const px = inter.pointer.clientX;
      const py = inter.pointer.clientY;
      scratch.ndc.set(
        rect.width > 0 ? ((px - rect.left) / rect.width) * 2 - 1 : 0,
        rect.height > 0 ? -(((py - rect.top) / rect.height) * 2 - 1) : 0,
      );
      raycaster.setFromCamera(scratch.ndc, camera);
      if (!raycaster.ray.intersectPlane(plane, scratch.hit)) scratch.hit.set(0, 1.0, 1.15);
      scratch.hit.x = THREE.MathUtils.clamp(scratch.hit.x, -1.5, 1.5);
      scratch.hit.y = THREE.MathUtils.clamp(scratch.hit.y, 0.3, 2.25);

      // 2) 同一束射线检测落点代理（3D 射线检测）
      const proxy = dropProxyRef.current;
      const near = proxy ? raycaster.intersectObject(proxy, false).length > 0 : false;
      inter.near = near;
      if (near !== s.near) {
        s.near = near;
        onZoneChange(near);
      }

      const wornScale = wornTransform.scale.x;
      const wornCenter = scratch.tmpCenter.set(
        wornTransform.position.x,
        wornTransform.position.y + 1.0 * wornScale,
        wornTransform.position.z,
      );
      if (near) {
        scratch.targetCenter.copy(wornCenter);
        scratch.targetCenter.z += 0.12;
        scratch.targetRot.copy(wornTransform.rotation);
      } else {
        scratch.targetCenter.copy(scratch.hit);
        const t = state.clock.elapsedTime;
        scratch.targetRot.set(
          THREE.MathUtils.clamp(s.vel.y * 0.045, -0.28, 0.28),
          Math.sin(t * 1.7) * 0.16 + Math.sin(t * 0.8 + 1) * 0.06,
          THREE.MathUtils.clamp(-s.vel.x * 0.06, -0.35, 0.35),
        );
      }
      const targetScale = near ? wornScale * 1.02 : wornScale * 0.8;

      if (!s.init) {
        s.init = true;
        s.center.copy(scratch.targetCenter);
        s.rot.copy(scratch.targetRot);
        s.scale = targetScale;
        s.vel.set(0, 0, 0);
      }

      // 3) 弹簧阻尼跟随（临界阻尼附近）
      const ax = (scratch.targetCenter.x - s.center.x) * 135 - s.vel.x * 19;
      const ay = (scratch.targetCenter.y - s.center.y) * 135 - s.vel.y * 19;
      const az = (scratch.targetCenter.z - s.center.z) * 135 - s.vel.z * 19;
      s.vel.x += ax * dt;
      s.vel.y += ay * dt;
      s.vel.z += az * dt;
      s.center.addScaledVector(s.vel, dt);
      const rotK = 1 - Math.exp(-dt * 11);
      s.rot.x += (scratch.targetRot.x - s.rot.x) * rotK;
      s.rot.y += (scratch.targetRot.y - s.rot.y) * rotK;
      s.rot.z += (scratch.targetRot.z - s.rot.z) * rotK;
      s.scale += (targetScale - s.scale) * (1 - Math.exp(-dt * 9));

      // 4) 写回变换（以衣服胸口为中心旋转，原点在脚底）
      scratch.offset.set(0, 1.0 * s.scale, 0).applyEuler(s.rot);
      tf.position.copy(s.center).sub(scratch.offset);
      tf.rotation.copy(s.rot);
      tf.scale.setScalar(s.scale);
      tf.opacity = near ? 0.96 : 1;

      impulseRef.current = near
        ? [0, 0, 0]
        : [
            THREE.MathUtils.clamp(-s.vel.x * 1.6, -5, 5),
            THREE.MathUtils.clamp(-Math.abs(s.vel.y) * 0.5, -3, 0),
            THREE.MathUtils.clamp(-s.vel.z * 1.2, -4, 4),
          ];
      inter.held = {
        position: [tf.position.x, tf.position.y, tf.position.z],
        rotation: [tf.rotation.x, tf.rotation.y, tf.rotation.z],
        scale: s.scale,
      };
      return;
    }

    // 拖拽落空 → 回位动画
    const r = s.returning;
    if (r) {
      r.t += dt / 0.32;
      const sample = sampleReturn(r.t);
      s.center.lerpVectors(r.from.center, r.toCenter, sample.progress);
      s.center.y += Math.sin(Math.PI * sample.progress) * 0.14;
      s.rot.set(
        THREE.MathUtils.lerp(r.from.rot.x, r.toRot.x, sample.progress),
        THREE.MathUtils.lerp(r.from.rot.y, r.toRot.y, sample.progress),
        THREE.MathUtils.lerp(r.from.rot.z, r.toRot.z, sample.progress),
      );
      s.scale = THREE.MathUtils.lerp(r.from.scale, r.toScale, sample.progress);
      scratch.offset.set(0, 1.0 * s.scale, 0).applyEuler(s.rot);
      tf.position.copy(s.center).sub(scratch.offset);
      tf.rotation.copy(s.rot);
      tf.scale.setScalar(s.scale);
      tf.opacity = sample.opacity;
      impulseRef.current = [-s.vel.x * 0.8, 0, 0];
      if (sample.done) {
        s.returning = null;
        inter.held = null;
        inter.near = false;
        setReturningId(null);
        onReturningRef.current(false);
      }
      return;
    }

    // 空闲：清理交互状态
    if (inter.held) inter.held = null;
    if (inter.near) inter.near = false;
  });

  const activeId = heldId ?? returningId;
  if (!activeId || !rig) return null;
  return (
    <GarmentInstance
      key={activeId}
      garmentId={activeId}
      rig={rig}
      transformRef={transformRef}
      impulseRef={impulseRef}
      clothEnabled
      clothIntensity={clothIntensity}
      lowPerf={lowPerf}
      reloadKey={reloadKeys[activeId] ?? 0}
      onError={(message) => onGarmentError(activeId, message)}
    />
  );
}

/**
 * 穿衣动画控制器：读取 fitStartRef 里的起点变换，按服装预设的时间曲线（600–1200ms）
 * 在 3D 空间里做位移 → 旋转 → 展开缩放 → 贴合回弹，结束后回调 onFittingDone(token)。
 */
function FittingController({
  garmentId,
  token,
  rig,
  fitStartRef,
  wornTransform,
  lowPerf,
  clothIntensity,
  reloadKey,
  onFittingDone,
  onGarmentError,
}: {
  garmentId: string;
  token: number;
  rig: ModelRig;
  fitStartRef: MutableRefObject<FitStartTransform | null>;
  wornTransform: GarmentTransformState;
  lowPerf: boolean;
  clothIntensity: number;
  reloadKey: number;
  onFittingDone: (token: number) => void;
  onGarmentError: (garmentId: string, message: string) => void;
}) {
  const garment = getGarment(garmentId);
  const preset = garment?.animationPreset ?? 'knit-soft';
  const spec = FITTING_ANIM_SPECS[preset];
  const [ready, setReady] = useState(false);
  const transformRef = useRef<GarmentTransformState>({
    position: new THREE.Vector3(),
    rotation: new THREE.Euler(),
    scale: new THREE.Vector3(1, 1, 1),
    opacity: 1,
  });
  const impulseRef = useRef<[number, number, number]>([0, 0, 0]);
  const run = useRef({
    token: -1,
    elapsed: 0,
    reported: false,
    start: { position: new THREE.Vector3(), rotation: new THREE.Euler(), scale: 1 },
  });

  useEffect(() => {
    setReady(false);
  }, [token, garmentId]);

  useFrame((state, delta) => {
    const r = run.current;
    if (r.token !== token) {
      r.token = token;
      r.elapsed = 0;
      r.reported = false;
      const start = fitStartRef.current;
      if (start) {
        r.start.position.set(start.position[0], start.position[1], start.position[2]);
        r.start.rotation.set(start.rotation[0], start.rotation[1], start.rotation[2]);
        r.start.scale = start.scale;
      } else {
        r.start.position.set(0.95, 0.3, 1.15);
        r.start.rotation.set(0.05, -0.5, -0.18);
        r.start.scale = wornTransform.scale.x * 0.8;
      }
      // 首帧先落到起点，避免衣服在原点闪一下
      const tf = transformRef.current;
      tf.position.copy(r.start.position);
      tf.rotation.copy(r.start.rotation);
      tf.scale.setScalar(r.start.scale);
      tf.opacity = 1;
    }
    if (!ready || r.reported) return;

    r.elapsed += Math.min(0.05, delta);
    const t = r.elapsed / (spec.duration / 1000);
    const s = sampleFitting(preset, t);
    const tf = transformRef.current;

    // 位移：起点 → 上身目标 + 抛物线抬升 + 轻微朝镜头拉近
    tf.position.lerpVectors(r.start.position, wornTransform.position, s.position);
    tf.position.y += spec.lift * s.lift;
    tf.position.z += 0.1 * s.lift;

    // 旋转：起点 → 0（或真人模式下的目标旋转）+ 惯性摆动
    tf.rotation.set(
      THREE.MathUtils.lerp(r.start.rotation.x, wornTransform.rotation.x, s.rotation) + s.sway * 0.45,
      THREE.MathUtils.lerp(r.start.rotation.y, wornTransform.rotation.y, s.rotation) + s.sway,
      THREE.MathUtils.lerp(r.start.rotation.z, wornTransform.rotation.z, s.rotation) - s.sway * 0.6,
    );

    // 缩放 + 展开（横向先收拢再展开）+ 落位回弹
    const baseScale = THREE.MathUtils.lerp(r.start.scale, wornTransform.scale.x, s.scale) * (1 + s.bounce);
    tf.scale.set(baseScale * s.unfoldX, baseScale * s.unfoldY, baseScale * s.unfoldX);
    tf.opacity = 1;

    // 布料冲量：落位时裙摆 / 衣摆晃一下再稳定
    const tsec = state.clock.elapsedTime;
    const kick = s.clothKick * spec.clothKick;
    impulseRef.current = [Math.sin(tsec * 8.2) * kick * 2.8, kick * 0.9, Math.cos(tsec * 7.1) * kick * 2.0];

    if (s.done) {
      tf.position.copy(wornTransform.position);
      tf.rotation.copy(wornTransform.rotation);
      tf.scale.copy(wornTransform.scale);
      tf.opacity = 1;
      impulseRef.current = [0, 0, 0];
      r.reported = true;
      onFittingDone(token);
    }
  });

  return (
    <GarmentInstance
      key={`${garmentId}-fit`}
      garmentId={garmentId}
      rig={rig}
      transformRef={transformRef}
      impulseRef={impulseRef}
      clothEnabled
      clothIntensity={clothIntensity}
      lowPerf={lowPerf}
      reloadKey={reloadKey}
      onReady={() => setReady(true)}
      onError={(message) => onGarmentError(garmentId, message)}
    />
  );
}

/* ------------------------------------------------------------------ */
/*  截图 / 重置视角 桥接                                                */
/* ------------------------------------------------------------------ */

function CaptureBridge({
  apiRef,
  resetSignalRef,
  viewRef,
}: {
  apiRef: MutableRefObject<StageApi | null>;
  resetSignalRef: MutableRefObject<(() => void) | null>;
  viewRef: MutableRefObject<CameraView | null>;
}) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    apiRef.current = {
      capture: (mime = 'image/png', quality?: number) => {
        try {
          gl.render(scene, camera);
          return gl.domElement.toDataURL(mime, quality);
        } catch {
          return null;
        }
      },
      resetCamera: () => resetSignalRef.current?.(),
      getCamera: () =>
        viewRef.current ?? { yaw: 0, pitch: 0, radius: 0, targetYaw: 0, targetPitch: 0, targetRadius: 0 },
    };
    return () => {
      apiRef.current = null;
    };
  }, [gl, scene, camera, apiRef, resetSignalRef, viewRef]);
  return null;
}

/* ------------------------------------------------------------------ */
/*  场景内容                                                            */
/* ------------------------------------------------------------------ */

function SceneContent(props: Stage3DProps) {
  const {
    phase,
    dragGarmentId,
    wornGarmentId,
    fittingToken,
    showBefore,
    person,
    interactionRef,
    fitStartRef,
    apiRef,
    perf,
    retryKey,
    garmentReloadKeys,
  } = props;
  const [modelAsset, setModelAsset] = useState<ModelAsset>({ status: 'loading', gltf: null, error: null });
  const [rig, setRig] = useState<ModelRig | null>(null);
  const [returningActive, setReturningActive] = useState(false);
  const dropProxyRef = useRef<THREE.Mesh | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);
  const cameraViewRef = useRef<CameraView | null>(null);
  const callbacksRef = useRef(props);
  callbacksRef.current = props;

  /* 1. 加载模特 GLB（带进度 / 失败重试） */
  useEffect(() => {
    let alive = true;
    setModelAsset({ status: 'loading', gltf: null, error: null });
    loadGlb(DEFAULT_MODEL.modelUrl, (p) => {
      if (alive) callbacksRef.current.onModelProgress(p);
    })
      .then((gltf) => {
        if (!alive) return;
        callbacksRef.current.onModelProgress(1);
        setModelAsset({ status: 'ready', gltf, error: null });
      })
      .catch((err: unknown) => {
        if (!alive) return;
        const message = err instanceof Error ? err.message : '3D 模特模型加载失败';
        setModelAsset({ status: 'error', gltf: null, error: message });
        callbacksRef.current.onModelError(message);
      });
    return () => {
      alive = false;
    };
  }, [retryKey]);

  /* 2. 克隆模特场景、拿骨架、替换材质 */
  useEffect(() => {
    if (modelAsset.status !== 'ready' || !modelAsset.gltf) return;
    const root = cloneSkeleton(modelAsset.gltf.scene);
    let found: THREE.SkinnedMesh | null = null;
    root.traverse((obj) => {
      if (!found && (obj as THREE.SkinnedMesh).isSkinnedMesh) found = obj as THREE.SkinnedMesh;
    });
    if (!found) {
      callbacksRef.current.onModelError('模特模型缺少蒙皮网格（SkinnedMesh）');
      return;
    }
    const mesh = found as THREE.SkinnedMesh;
    const material = (mesh.material as THREE.MeshStandardMaterial).clone();
    material.vertexColors = true;
    material.roughness = 0.56;
    material.metalness = 0.03;
    material.envMapIntensity = 0.65;
    material.needsUpdate = true;
    mesh.material = material;
    mesh.castShadow = true;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    const bones = new Map<string, THREE.Bone>();
    mesh.skeleton.bones.forEach((b) => bones.set(b.name, b));
    setRig({ root, mesh, bones });
    callbacksRef.current.onModelReady();
    return () => {
      material.dispose();
      setRig(null);
    };
  }, [modelAsset]);

  /* 3. 模特骨骼待机动画（呼吸、轻微摆动；衣服蒙皮会跟着骨骼动） */
  useFrame((state) => {
    if (!rig) return;
    const t = state.clock.elapsedTime;
    const energy = phase === 'fitting' ? 1 : phase === 'near-model' ? 0.65 : phase === 'dragging' ? 0.45 : 0.22;
    const b = rig.bones;
    const hips = b.get('Hips');
    const spine = b.get('Spine');
    const chest = b.get('Chest');
    const neck = b.get('Neck');
    const head = b.get('Head');
    const la = b.get('LeftUpperArm');
    const ra = b.get('RightUpperArm');
    const lf = b.get('LeftForeArm');
    const rf = b.get('RightForeArm');
    if (hips) hips.rotation.z = Math.sin(t * 0.55) * 0.008;
    if (spine) {
      spine.rotation.y = Math.sin(t * 0.8) * 0.02 + Math.sin(t * 3.6) * 0.035 * energy;
      spine.rotation.z = Math.sin(t * 0.7 + 0.4) * 0.01;
    }
    if (chest) chest.rotation.z = Math.sin(t * 0.65 + 0.8) * 0.012;
    if (neck) neck.rotation.y = Math.sin(t * 0.5 + 0.3) * 0.02;
    if (head) {
      head.rotation.y = Math.sin(t * 0.46 + 0.9) * 0.04;
      head.rotation.x = Math.sin(t * 0.72) * 0.015;
    }
    if (la) {
      la.rotation.x = Math.sin(t * 0.9) * 0.025;
      la.rotation.z = -Math.sin(t * 0.6) * 0.015 - 0.015;
    }
    if (ra) {
      ra.rotation.x = -Math.sin(t * 0.9 + 0.6) * 0.025;
      ra.rotation.z = Math.sin(t * 0.6) * 0.015 + 0.015;
    }
    if (lf) lf.rotation.x = Math.sin(t * 0.85 + 0.5) * 0.02;
    if (rf) rf.rotation.x = -Math.sin(t * 0.85 + 1.1) * 0.02;
  });

  /* 4. 真人模式：隐藏 3D 模特本体，显示照片立牌 */
  useEffect(() => {
    if (rig) rig.mesh.visible = !person;
  }, [rig, person]);

  const layout = useMemo<PersonStageLayout | null>(
    () => (person ? computePersonStageLayout(person.image.width / person.image.height, person.detection.bodyBox) : null),
    [person],
  );
  const photoTexture = usePhotoTexture(person?.image.dataUrl ?? null);

  /* 5. 上身目标变换（默认模特 / 真人照片上的 3D 服装位置） */
  const wornTransform = useMemo<GarmentTransformState>(() => {
    if (layout) {
      return {
        position: new THREE.Vector3(...layout.garment.position),
        rotation: new THREE.Euler(0, 0, 0),
        scale: new THREE.Vector3(layout.garment.scale, layout.garment.scale, layout.garment.scale),
        opacity: 1,
      };
    }
    return {
      position: new THREE.Vector3(...MANNEQUIN_GARMENT_TRANSFORM.position),
      rotation: new THREE.Euler(...MANNEQUIN_GARMENT_TRANSFORM.rotation),
      scale: new THREE.Vector3(
        MANNEQUIN_GARMENT_TRANSFORM.scale,
        MANNEQUIN_GARMENT_TRANSFORM.scale,
        MANNEQUIN_GARMENT_TRANSFORM.scale,
      ),
      opacity: 1,
    };
  }, [layout]);

  /* 6. 当前可见的服装角色 */
  const dragging = phase === 'dragging' || phase === 'near-model';
  const heldId = dragging ? dragGarmentId : null;
  const fittingId = phase === 'fitting' ? dragGarmentId : null;
  const wornVisibleId = showBefore
    ? null
    : phase === 'worn' || phase === 'error'
      ? wornGarmentId
      : dragging
        ? wornGarmentId && wornGarmentId !== dragGarmentId
          ? wornGarmentId
          : null
        : null;
  const showWorn = !!wornVisibleId && !returningActive;

  /* 7. 落点检测代理（不可见圆柱 / 胶囊近似，仅用于 Raycaster 检测） */
  const proxy = layout
    ? {
        position: [layout.body.centerX, layout.body.bottomY + layout.body.height * 0.5, 0.02] as [number, number, number],
        scale: [Math.max(0.5, layout.body.width * 0.62) / 0.5, layout.body.height * 1.04, 0.62 / 0.5] as [number, number, number],
      }
    : { position: [0, 1.0, 0] as [number, number, number], scale: [1.3, 2.05, 1.3] as [number, number, number] };

  return (
    <>
      <color attach="background" args={['#e8e1d4']} />
      <fog attach="fog" args={['#e8e1d4', 8, 16]} />
      <StageSet interactionRef={interactionRef} />
      <Lighting shadows={perf.shadows} />
      <CameraRig interactionRef={interactionRef} resetSignalRef={resetCameraRef} viewRef={cameraViewRef} />

      {rig && <primitive object={rig.root} />}
      {person && layout && <PersonStandee layout={layout} texture={photoTexture} />}

      {/* 落点代理：visible=false，但 Raycaster 仍可检测 */}
      <mesh ref={dropProxyRef} position={proxy.position} scale={proxy.scale} visible={false}>
        <cylinderGeometry args={[0.5, 0.5, 1, 20]} />
        <meshBasicMaterial />
      </mesh>

      {rig && showWorn && wornVisibleId && (
        <WornGarment
          key={wornVisibleId}
          garmentId={wornVisibleId}
          rig={rig}
          transform={wornTransform}
          phase={phase}
          showBefore={showBefore}
          lowPerf={perf.lowPerf}
          clothIntensity={perf.clothIntensity}
          reloadKey={garmentReloadKeys[wornVisibleId] ?? 0}
          onPick={(x, y) => callbacksRef.current.onStageGarmentPick(wornVisibleId, x, y)}
          onError={(message) => callbacksRef.current.onGarmentError(wornVisibleId, message)}
        />
      )}

      <HeldController
        heldId={heldId}
        rig={rig}
        phase={phase}
        dragGarmentId={dragGarmentId}
        wornTransform={wornTransform}
        interactionRef={interactionRef}
        dropProxyRef={dropProxyRef}
        lowPerf={perf.lowPerf}
        clothIntensity={perf.clothIntensity}
        reloadKeys={garmentReloadKeys}
        onZoneChange={(near) => callbacksRef.current.onZoneChange(near)}
        onReturning={setReturningActive}
        onGarmentError={(id, message) => callbacksRef.current.onGarmentError(id, message)}
      />

      {rig && fittingId && (
        <FittingController
          key={`${fittingId}-${fittingToken}`}
          garmentId={fittingId}
          token={fittingToken}
          rig={rig}
          fitStartRef={fitStartRef}
          wornTransform={wornTransform}
          lowPerf={perf.lowPerf}
          clothIntensity={perf.clothIntensity}
          reloadKey={garmentReloadKeys[fittingId] ?? 0}
          onFittingDone={(token) => callbacksRef.current.onFittingDone(token)}
          onGarmentError={(id, message) => callbacksRef.current.onGarmentError(id, message)}
        />
      )}

      <CaptureBridge apiRef={apiRef} resetSignalRef={resetCameraRef} viewRef={cameraViewRef} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Canvas 外壳                                                         */
/* ------------------------------------------------------------------ */

export function Stage3D(props: Stage3DProps) {
  const { perf, webglOk } = props;
  const [lost, setLost] = useState(false);
  const [canvasKey, setCanvasKey] = useState(0);

  if (!webglOk) {
    return (
      <div className="stage-fallback" role="alert">
        <strong>当前环境不支持 WebGL 3D</strong>
        <p>请开启浏览器硬件加速，或换用支持 WebGL 2 的现代浏览器后再试。</p>
      </div>
    );
  }

  if (lost) {
    return (
      <div className="stage-fallback" role="alert">
        <strong>3D 渲染上下文丢失</strong>
        <p>可能是显卡资源不足。重新加载 3D 场景即可继续试穿。</p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => {
            setLost(false);
            setCanvasKey((k) => k + 1);
          }}
        >
          重新加载 3D 场景
        </button>
      </div>
    );
  }

  return (
    <Canvas
      key={canvasKey}
      className="stage-canvas"
      dpr={perf.dpr}
      shadows={perf.shadows}
      gl={{
        antialias: perf.antialias,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      }}
      camera={{
        fov: 30,
        near: 0.1,
        far: 60,
        position: DEFAULT_MODEL.defaultCameraPosition,
      }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.02;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        const dom = gl.domElement;
        const onLost = (event: Event) => {
          event.preventDefault();
          setLost(true);
        };
        dom.addEventListener('webglcontextlost', onLost, false);
      }}
    >
      <SceneContent {...props} />
    </Canvas>
  );
}

export { MODEL_HEIGHT };
