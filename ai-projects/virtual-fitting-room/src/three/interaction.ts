import type { Bone, Euler, Object3D, SkinnedMesh, Vector3 } from 'three';

/** 加载并克隆后的模特骨架 / 蒙皮网格（服装网格会按骨骼名重绑定到它）。 */
export interface ModelRig {
  root: Object3D;
  mesh: SkinnedMesh;
  bones: Map<string, Bone>;
}

/** 穿衣动画起点（拖拽松手瞬间的手持变换 / 快捷试穿的入场变换）。 */
export type FitStartTransform = {
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
};

/** 3D 服装的变换（世界坐标，position 对应服装 GLB 原点：脚底中心）。 */
export interface GarmentTransformState {
  position: Vector3;
  rotation: Euler;
  scale: Vector3;
  opacity: number;
}

/** 从衣柜卡片拖拽时，记录卡片在屏幕上的位置，用于落空时 3D 衣服飞回卡片方向。 */
export interface DragOrigin {
  /** 相对舞台的归一化坐标（-1..1） */
  ndcX: number;
  ndcY: number;
  /** 飞回时缩小到的比例 */
  scale: number;
}

/**
 * DOM（衣柜卡片 / 窗口指针事件）与 3D 场景之间的共享交互状态。
 * 指针坐标由 hook 写入，场景每帧做 3D 射线检测并回写 near / held。
 */
export interface InteractionState {
  pointer: { active: boolean; clientX: number; clientY: number };
  /** 当前指针是否落在 3D 模特落点区域（射线检测结果） */
  near: boolean;
  /** 当前手持衣服的 3D 变换（拖拽结束瞬间由 hook 读取，作为穿衣动画起点） */
  held: { position: [number, number, number]; rotation: [number, number, number]; scale: number } | null;
  dragSource: 'wardrobe' | 'stage' | null;
  dragOrigin: DragOrigin | null;
  /** 指针按下时是否命中了 3D 场景中穿在身上的衣服（用于区分旋转视角与拖动衣服） */
  pickedGarment: boolean;
}

export function createInteractionState(): InteractionState {
  return {
    pointer: { active: false, clientX: 0, clientY: 0 },
    near: false,
    held: null,
    dragSource: null,
    dragOrigin: null,
    pickedGarment: false,
  };
}

/** 3D 舞台暴露给 React 层的命令接口（截图导出 / 重置视角 / 相机状态）。 */
export interface StageApi {
  capture: (mime?: string, quality?: number) => string | null;
  resetCamera: () => void;
  /** 当前摄像机轨道参数（yaw / pitch / radius，含目标值与当前值），用于调试与端到端验证 */
  getCamera: () => CameraView;
}

/** 摄像机轨道参数：当前值（平滑后）与目标值。 */
export interface CameraView {
  yaw: number;
  pitch: number;
  radius: number;
  targetYaw: number;
  targetPitch: number;
  targetRadius: number;
}
