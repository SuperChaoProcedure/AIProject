import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

/**
 * GLB/GLTF 加载与资源释放。
 * - 所有 3D 资产通过这里加载，带真实加载进度回调；
 * - 同一 URL 只加载一次（缓存 Promise），失败不会缓存，便于重试；
 * - 页面卸载 / 舞台卸载时调用 disposeAssetCache() 释放 geometry / material / texture。
 */

export type GlbProgress = (ratio: number) => void;

const cache = new Map<string, Promise<GLTF>>();
const progressListeners = new Map<string, Set<GlbProgress>>();

export function getCachedGlb(url: string): Promise<GLTF> | undefined {
  return cache.get(url);
}

export function loadGlb(url: string, onProgress?: GlbProgress): Promise<GLTF> {
  if (onProgress) {
    let set = progressListeners.get(url);
    if (!set) {
      set = new Set();
      progressListeners.set(url, set);
    }
    set.add(onProgress);
  }
  let promise = cache.get(url);
  if (!promise) {
    const loader = new GLTFLoader();
    promise = new Promise<GLTF>((resolve, reject) => {
      loader.load(
        url,
        (gltf) => {
          const set = progressListeners.get(url);
          set?.forEach((cb) => cb(1));
          resolve(gltf);
        },
        (event) => {
          if (!event.total) return;
          const ratio = Math.min(0.99, event.loaded / event.total);
          const set = progressListeners.get(url);
          set?.forEach((cb) => cb(ratio));
        },
        (error) => {
          cache.delete(url);
          reject(error instanceof Error ? error : new Error(`模型加载失败：${url}`));
        },
      );
    });
    cache.set(url, promise);
  }
  return promise;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => materials.add(m));
    else if (material) materials.add(material);
  });
  materials.forEach((material) => {
    for (const value of Object.values(material)) {
      if (value && (value as THREE.Texture).isTexture) textures.add(value as THREE.Texture);
    }
    material.dispose();
  });
  textures.forEach((texture) => texture.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

/** 释放所有已缓存的 GLB 资产（页面关闭 / 舞台卸载时调用）。 */
export function disposeAssetCache(): void {
  cache.forEach((promise) => {
    promise
      .then((gltf) => disposeObject3D(gltf.scene))
      .catch(() => {
        /* 加载失败的条目无需释放 */
      });
  });
  cache.clear();
  progressListeners.clear();
}
