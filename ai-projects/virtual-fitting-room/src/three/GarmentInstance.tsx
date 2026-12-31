import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { getGarment } from '../data/garments';
import { createClothSolver, type ClothSolver } from './cloth';
import { loadGlb } from './glb';
import type { GarmentTransformState, ModelRig } from './interaction';

interface GarmentInstanceProps {
  garmentId: string;
  rig: ModelRig | null;
  /** 由上层控制器每帧写入的世界坐标变换 */
  transformRef: MutableRefObject<GarmentTransformState>;
  /** 布料模拟的惯性冲量（世界空间，相对量级） */
  impulseRef?: MutableRefObject<[number, number, number]>;
  clothEnabled?: boolean;
  clothIntensity?: number;
  lowPerf: boolean;
  reloadKey?: number;
  pickable?: boolean;
  onPick?: (clientX: number, clientY: number) => void;
  onReady?: () => void;
  onError?: (message: string) => void;
}

interface AssetState {
  status: 'loading' | 'ready' | 'error';
  gltf: Awaited<ReturnType<typeof loadGlb>> | null;
  error: string | null;
}

/**
 * 3D 服装实例：
 * - 加载独立 GLB 服装网格（含骨骼权重）；
 * - 按骨骼名把网格的骨架重绑定到模特的实时骨架（模特呼吸/摆动时衣服跟着动）；
 * - 每帧应用外部变换（手持 / 穿衣动画 / 上身）与布料模拟（Verlet + 碰撞近似）；
 * - 支持 3D 射线拾取（onPointerDown 命中后可直接拖动身上的衣服）。
 */
export function GarmentInstance({
  garmentId,
  rig,
  transformRef,
  impulseRef,
  clothEnabled = true,
  clothIntensity = 1,
  lowPerf,
  reloadKey = 0,
  pickable = false,
  onPick,
  onReady,
  onError,
}: GarmentInstanceProps) {
  const { gl } = useThree();
  const garment = getGarment(garmentId);
  const [asset, setAsset] = useState<AssetState>({ status: 'loading', gltf: null, error: null });
  const [mesh, setMesh] = useState<THREE.SkinnedMesh | null>(null);
  const solverRef = useRef<ClothSolver | null>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const errorRef = useRef(onError);
  errorRef.current = onError;

  // 1. 加载 GLB
  useEffect(() => {
    if (!garment) return;
    let alive = true;
    setAsset({ status: 'loading', gltf: null, error: null });
    loadGlb(garment.garmentMeshUrl)
      .then((gltf) => {
        if (alive) setAsset({ status: 'ready', gltf, error: null });
      })
      .catch((err: unknown) => {
        if (!alive) return;
        const message = err instanceof Error ? err.message : '服装模型加载失败';
        setAsset({ status: 'error', gltf: null, error: message });
      });
    return () => {
      alive = false;
    };
  }, [garment?.garmentMeshUrl, reloadKey]);

  useEffect(() => {
    if (asset.status === 'error') errorRef.current?.(asset.error ?? '服装模型加载失败，请重试。');
  }, [asset.status, asset.error]);

  // 2. 构建网格 + 重绑定骨架 + 布料求解器
  useEffect(() => {
    if (!rig || !garment || asset.status !== 'ready' || !asset.gltf) return;
    let src: THREE.SkinnedMesh | null = null;
    asset.gltf.scene.traverse((obj) => {
      if (!src && (obj as THREE.SkinnedMesh).isSkinnedMesh) src = obj as THREE.SkinnedMesh;
    });
    if (!src) {
      errorRef.current?.('服装模型缺少蒙皮网格');
      return;
    }
    const source = src as THREE.SkinnedMesh;
    const geometry = source.geometry.clone();
    // 给布料位移留出包围球余量，保证射线拾取 / 视锥裁剪稳定
    geometry.computeBoundingSphere();
    if (geometry.boundingSphere) {
      geometry.boundingSphere.center.set(0, 0.95, 0);
      geometry.boundingSphere.radius = Math.max(geometry.boundingSphere.radius, 1.35);
    }
    const material = (source.material as THREE.MeshStandardMaterial).clone();
    material.side = THREE.DoubleSide;
    material.vertexColors = true;
    material.shadowSide = THREE.DoubleSide;
    material.transparent = false;
    material.opacity = 1;
    material.envMapIntensity = 0.7;
    material.needsUpdate = true;

    const instance = new THREE.SkinnedMesh(geometry, material);
    instance.name = `${garment.id}-instance`;
    instance.castShadow = true;
    instance.receiveShadow = false;
    instance.frustumCulled = false;

    // 按骨骼名重绑定到模特的实时骨架（服装 GLB 与模特 GLB 使用同一套绑定姿势）
    const modelBones = rig.mesh.skeleton.bones;
    const boneByName = new Map(modelBones.map((b) => [b.name, b]));
    const bones = source.skeleton.bones.map((b) => boneByName.get(b.name) ?? b);
    const boneInverses = source.skeleton.boneInverses.map((m) => m.clone());
    const skeleton = new THREE.Skeleton(bones, boneInverses);
    instance.bind(skeleton, new THREE.Matrix4());

    // 初始变换先同步一次，避免首帧闪到原点
    const tf = transformRef.current;
    instance.position.copy(tf.position);
    instance.rotation.copy(tf.rotation);
    instance.scale.copy(tf.scale);

    const solver = createClothSolver(geometry, garment.clothConfig, lowPerf);
    solverRef.current = solver;
    setMesh(instance);
    readyRef.current?.();

    return () => {
      solver.dispose();
      solverRef.current = null;
      skeleton.dispose?.();
      geometry.dispose();
      material.dispose();
      setMesh(null);
    };
  }, [rig, garment, asset.status, asset.gltf, lowPerf, transformRef]);

  // 3. 每帧：应用变换 + 布料模拟
  useFrame((state, delta) => {
    const instance = mesh;
    if (!instance) return;
    const tf = transformRef.current;
    instance.position.copy(tf.position);
    instance.rotation.copy(tf.rotation);
    instance.scale.copy(tf.scale);
    const material = instance.material as THREE.MeshStandardMaterial;
    if (material.opacity !== tf.opacity) {
      material.opacity = tf.opacity;
      material.transparent = tf.opacity < 0.999;
      material.depthWrite = tf.opacity >= 0.999;
    }
    const solver = solverRef.current;
    if (solver && clothEnabled) {
      const t = state.clock.elapsedTime;
      const wind: [number, number, number] = [
        Math.sin(t * 1.15) * 0.85 + Math.sin(t * 2.3 + 1.2) * 0.35,
        0,
        Math.cos(t * 0.9) * 0.45 + 0.35,
      ];
      const impulse = impulseRef?.current ?? [0, 0, 0];
      solver.step(delta, { time: t, wind, impulse, intensity: clothIntensity });
    }
  });

  const handlePick = (event: ThreeEvent<PointerEvent>) => {
    if (!pickable || !onPick) return;
    event.stopPropagation();
    onPick(event.nativeEvent.clientX, event.nativeEvent.clientY);
  };

  if (!mesh) return null;
  return (
    <primitive
      object={mesh}
      onPointerDown={handlePick}
      onPointerOver={() => {
        if (pickable) gl.domElement.style.cursor = 'grab';
      }}
      onPointerOut={() => {
        if (pickable) gl.domElement.style.cursor = '';
      }}
    />
  );
}
