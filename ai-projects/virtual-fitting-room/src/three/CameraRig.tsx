import { useEffect, useRef, type MutableRefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { CameraView, InteractionState } from './interaction';

interface CameraRigProps {
  interactionRef: MutableRefObject<InteractionState>;
  /** 由 CaptureBridge 注入的「重置视角」函数 */
  resetSignalRef: MutableRefObject<(() => void) | null>;
  /** 每帧写回当前摄像机轨道参数，供调试 / 验证读取 */
  viewRef: MutableRefObject<CameraView | null>;
}

const DEFAULT_YAW = 0;
const DEFAULT_PITCH = 0.075;
const DEFAULT_RADIUS = 4.35;
const TARGET = new THREE.Vector3(0, 0.94, 0);
const MIN_RADIUS = 2.9;
const MAX_RADIUS = 6.2;
const MIN_PITCH = -0.12;
const MAX_PITCH = 0.52;
const MAX_YAW = 1.05;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/**
 * 3D 摄像机控制：鼠标 / 单指拖动旋转视角，滚轮 / 双指捏合缩放。
 * 指针按在场景里的衣服上时（interactionRef.pickedGarment），不旋转视角，交给衣服拖拽逻辑。
 */
export function CameraRig({ interactionRef, resetSignalRef, viewRef }: CameraRigProps) {
  const { camera, gl } = useThree();
  const state = useRef({
    yaw: DEFAULT_YAW,
    pitch: DEFAULT_PITCH,
    radius: DEFAULT_RADIUS,
    targetYaw: DEFAULT_YAW,
    targetPitch: DEFAULT_PITCH,
    targetRadius: DEFAULT_RADIUS,
    pointers: new Map<number, { x: number; y: number }>(),
    mode: 'none' as 'none' | 'orbit' | 'pinch',
    lastX: 0,
    lastY: 0,
    pinchDist: 0,
  });

  useEffect(() => {
    resetSignalRef.current = () => {
      const s = state.current;
      s.targetYaw = DEFAULT_YAW;
      s.targetPitch = DEFAULT_PITCH;
      s.targetRadius = DEFAULT_RADIUS;
    };
    return () => {
      resetSignalRef.current = null;
    };
  }, [resetSignalRef]);

  useEffect(() => {
    const dom = gl.domElement;
    const s = state.current;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (s.pointers.size === 1) {
        if (interactionRef.current.pickedGarment) {
          s.mode = 'none';
          return;
        }
        s.mode = 'orbit';
        s.lastX = e.clientX;
        s.lastY = e.clientY;
      } else if (s.pointers.size === 2) {
        const pts = [...s.pointers.values()];
        s.mode = 'pinch';
        s.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
    };

    const onMove = (e: PointerEvent) => {
      if (!s.pointers.has(e.pointerId)) return;
      s.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (interactionRef.current.pickedGarment) {
        s.mode = 'none';
        return;
      }
      if (s.mode === 'orbit' && s.pointers.size === 1) {
        const dx = e.clientX - s.lastX;
        const dy = e.clientY - s.lastY;
        s.lastX = e.clientX;
        s.lastY = e.clientY;
        s.targetYaw = clamp(s.targetYaw - dx * 0.0062, -MAX_YAW, MAX_YAW);
        s.targetPitch = clamp(s.targetPitch + dy * 0.0042, MIN_PITCH, MAX_PITCH);
      } else if (s.mode === 'pinch' && s.pointers.size === 2) {
        const pts = [...s.pointers.values()];
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (s.pinchDist > 0 && dist > 0) {
          s.targetRadius = clamp(s.targetRadius * (s.pinchDist / dist), MIN_RADIUS, MAX_RADIUS);
        }
        s.pinchDist = dist;
      }
    };

    const onUp = (e: PointerEvent) => {
      s.pointers.delete(e.pointerId);
      if (s.pointers.size === 0) {
        s.mode = 'none';
      } else if (s.pointers.size === 1) {
        const p = [...s.pointers.values()][0];
        s.mode = 'orbit';
        s.lastX = p.x;
        s.lastY = p.y;
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      s.targetRadius = clamp(s.targetRadius * (1 + e.deltaY * 0.0012), MIN_RADIUS, MAX_RADIUS);
    };

    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      dom.removeEventListener('wheel', onWheel);
      s.pointers.clear();
      s.mode = 'none';
    };
  }, [gl, interactionRef]);

  useFrame((_, delta) => {
    const s = state.current;
    const dt = Math.min(0.05, delta);
    const k = 1 - Math.exp(-dt * 9);
    s.yaw += (s.targetYaw - s.yaw) * k;
    s.pitch += (s.targetPitch - s.pitch) * k;
    s.radius += (s.targetRadius - s.radius) * k;
    const cosPitch = Math.cos(s.pitch);
    camera.position.set(
      TARGET.x + s.radius * Math.sin(s.yaw) * cosPitch,
      TARGET.y + s.radius * Math.sin(s.pitch),
      TARGET.z + s.radius * Math.cos(s.yaw) * cosPitch,
    );
    camera.lookAt(TARGET);
    viewRef.current = {
      yaw: s.yaw,
      pitch: s.pitch,
      radius: s.radius,
      targetYaw: s.targetYaw,
      targetPitch: s.targetPitch,
      targetRadius: s.targetRadius,
    };
  });

  return null;
}
