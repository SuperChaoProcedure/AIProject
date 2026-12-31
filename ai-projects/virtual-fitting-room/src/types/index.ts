/** 全应用共享的数据结构定义（Garment / Model / TryOnTask 等）。 */

export type GarmentCategory = '外套' | '连衣裙' | '针织' | '衬衫';

/** 每件衣服的 3D 穿衣动画预设，对应 three/animation.ts 里的关键帧曲线。 */
export type AnimationPreset = 'coat-swing' | 'dress-flow' | 'knit-soft' | 'shirt-crisp';

export interface Vec2 {
  x: number;
  y: number;
}

export type Vec3 = [number, number, number];

/** 归一化矩形：x/y/w/h 都是相对图片宽高的 0..1 比例。 */
export interface NormalizedBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 3D 服装网格与模特的骨骼绑定关系。 */
export interface SkeletonBinding {
  /** 骨骼所在的 GLB（模特模型内置骨架，服装网格按骨骼名重绑定到它） */
  skeletonUrl: string;
  /** 服装权重引用到的骨骼名 */
  bones: string[];
}

/** 布料模拟参数（Verlet 质点弹簧 + 胶囊碰撞近似）。 */
export interface ClothConfig {
  type: 'verlet-tube';
  rings: number;
  segments: number;
  /** 每行顶点数：闭口环绕 = segments，前中开口（门襟 / 开衫 / V 领）= segments + 1 */
  columns: number;
  /** 是否闭口环绕（false 表示前中开口，首尾两列不相连） */
  closed: boolean;
  simStartRow: number;
  gravity: number;
  damping: number;
  stiffness: number;
  iterations: number;
  windStrength: number;
  /** 形状记忆：把质点拉回静止版型的弹簧系数，避免布料被风/惯性吹得过度膨胀 */
  shapeMemory: number;
  maxOffset: number;
  /** 沿 Y 轴的身体碰撞椭圆截面（rx 为左右半轴、rz 为前后半轴，从下到上；略小于模特躯干，避免静止版型被顶开） */
  collision: { y: number; rx: number; rz: number }[];
}

/** 2D 试穿结果合成（mock 服务）用的海报式摆放参数。 */
export interface GarmentPosterPlacement {
  position: Vec2;
  scale: Vec2;
  rotation: number;
  overlayOpacity: number;
}

export interface Garment {
  id: string;
  name: string;
  nameEn: string;
  category: GarmentCategory;
  /** 透明背景抠图（仅用于 mock 真人结果合成与 UI，不用于主试衣场景） */
  image: string;
  /** 商品卡图（衣柜缩略图，2D 仅用于 UI） */
  cardImage: string;
  color: string;
  colorName: string;
  size: string;
  price: number;
  fabric: string;
  fitNote: string;
  description: string;
  tags: string[];
  /** 3D 服装模型地址（GLB，带骨骼权重） */
  modelUrl: string;
  /** 独立 3D 服装网格地址（与 modelUrl 同一 GLB，保留字段便于替换为单独的 mesh 资源） */
  garmentMeshUrl: string;
  /** 服装在默认模特身上的 3D 摆放（相对模特原点：脚底中心） */
  modelPosition: Vec3;
  modelScale: Vec3;
  modelRotation: Vec3;
  animationPreset: AnimationPreset;
  skeletonBinding: SkeletonBinding;
  clothConfig: ClothConfig;
  /** 2D mock 合成参数（真人照片结果图用） */
  poster: GarmentPosterPlacement;
}

export type ModelType = 'default' | 'person';

/** 默认 3D 数字模特。 */
export interface Model {
  id: string;
  name: string;
  subtitle: string;
  /** 小头像（UI） */
  preview: string;
  /** 模特展示图（仅用于对比区域的兜底/UI） */
  image: string;
  type: 'default';
  /** 人体框宽高比（体宽 / 体高） */
  bodyRatio: number;
  /** 图片内的人体框（头到脚），供真人模式与 2D 合成参考 */
  bodyBox: NormalizedBox;
  /** 图片宽高比 */
  aspect: number;
  /** 3D 模特模型（GLB，含 SkinnedMesh + 骨架） */
  modelUrl: string;
  /** 骨架所在资源（GLB 内置骨架） */
  skeletonUrl: string;
  /** 3D 摄像机默认位置 */
  defaultCameraPosition: Vec3;
}

/** 上传并校验后的真人照片。 */
export interface PersonImage {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  dataUrl: string;
  width: number;
  height: number;
  createdAt: number;
}

/** 人物检测结果（mock 版为真实的像素前景分析）。 */
export interface PersonDetection {
  personImageId: string;
  found: boolean;
  count: number;
  bodyBox: NormalizedBox;
  /** 人体框内前景占比 */
  coverage: number;
  /** 0..1 置信度 */
  confidence: number;
  pose: 'front';
  /** 体宽 / 体高 */
  bodyRatio: number;
  method: 'foreground-analysis' | 'fallback';
  summary: string;
}

/** 送给试穿服务的衣服参数（与 Garment 结构兼容）。 */
export interface GarmentInput {
  garmentId: string;
  image: string;
  modelPosition: Vec2;
  modelScale: Vec2;
  modelRotation: number;
  overlayOpacity?: number;
}

export type TryOnStatus = 'queued' | 'processing' | 'succeeded' | 'failed';

export interface TryOnTask {
  id: string;
  personImage: PersonImage;
  garmentId: string;
  status: TryOnStatus;
  /** 0..100 */
  progress: number;
  resultImage: string | null;
  error: string | null;
  createdAt: number;
  updatedAt: number;
  finishedAt?: number | null;
}

/** 灵感册里保存的一套造型。 */
export interface SavedLook {
  id: string;
  createdAt: number;
  garmentId: string;
  garmentName: string;
  modelLabel: string;
  thumb: string;
}
