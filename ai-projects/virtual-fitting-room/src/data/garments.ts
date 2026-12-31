import { DEFAULT_CLOTH_CONFIG } from '../three/cloth';
import type { ClothConfig, Garment, GarmentInput } from '../types';
import { DEFAULT_MODEL } from './models';
import { GARMENT_3D_META } from './garment3d.generated';

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

function clothOf(id: string, overrides: Partial<ClothConfig> = {}): ClothConfig {
  const meta = GARMENT_3D_META[id];
  return {
    type: 'verlet-tube',
    rings: meta.rings,
    segments: meta.segments,
    columns: meta.columns,
    closed: meta.closed,
    simStartRow: meta.simStartRow,
    gravity: DEFAULT_CLOTH_CONFIG.gravity,
    damping: DEFAULT_CLOTH_CONFIG.damping,
    stiffness: DEFAULT_CLOTH_CONFIG.stiffness,
    iterations: DEFAULT_CLOTH_CONFIG.iterations,
    windStrength: DEFAULT_CLOTH_CONFIG.windStrength,
    shapeMemory: DEFAULT_CLOTH_CONFIG.shapeMemory,
    maxOffset: DEFAULT_CLOTH_CONFIG.maxOffset,
    collision: DEFAULT_CLOTH_CONFIG.collision,
    ...overrides,
  };
}

/**
 * 衣柜数据（全部为 3D 服装）：
 * - garmentMeshUrl / modelUrl 指向 public/assets/garments/*.glb，带骨骼权重，可绑定到默认模特的骨架；
 * - modelPosition / modelScale / modelRotation 是服装在默认模特（原点在脚底中心）上的 3D 摆放；
 * - clothConfig 描述布料模拟所需的网格拓扑与物理参数；
 * - poster 仅供 mock 真人结果图（2D 合成）与对比区域使用。
 */
export const GARMENTS: Garment[] = [
  {
    id: 'trench',
    name: '驼色双排扣风衣',
    nameEn: 'The Belted Trench',
    category: '外套',
    image: asset('assets/garments/trench-cutout.webp'),
    cardImage: asset('assets/garments/trench-card.webp'),
    color: '#b98a5c',
    colorName: '驼色',
    size: 'M',
    price: 1680,
    fabric: '羊毛混纺斜纹 · 320g',
    fitNote: '落肩直筒版型，腰间系带收腰，衣长至大腿中段',
    description: '经典双排扣与肩章设计，腰带随手一系就有轮廓；3D 版衣摆与袖口带惯性摆动，适合 12–20℃ 的换季天气。',
    tags: ['通勤', '换季'],
    modelUrl: asset('assets/garments/trench.glb'),
    garmentMeshUrl: asset('assets/garments/trench.glb'),
    modelPosition: [0, 0, 0],
    modelScale: [1, 1, 1],
    modelRotation: [0, 0, 0],
    animationPreset: 'coat-swing',
    skeletonBinding: {
      skeletonUrl: DEFAULT_MODEL.skeletonUrl,
      bones: ['Hips', 'Spine', 'Chest', 'Neck', 'LeftShoulder', 'RightShoulder', 'LeftUpperArm', 'RightUpperArm', 'LeftForeArm', 'RightForeArm', 'LeftThigh', 'RightThigh'],
    },
    clothConfig: clothOf('trench', { windStrength: 0.72, stiffness: 0.78, gravity: 2.6, maxOffset: 0.14 }),
    poster: { position: { x: 0.494, y: 0.436 }, scale: { x: 1.16, y: 0.52 }, rotation: 0, overlayOpacity: 1 },
  },
  {
    id: 'dress',
    name: '祖母绿真丝吊带裙',
    nameEn: 'Emerald Silk Slip',
    category: '连衣裙',
    image: asset('assets/garments/dress-cutout.webp'),
    cardImage: asset('assets/garments/dress-card.webp'),
    color: '#1f7a52',
    colorName: '祖母绿',
    size: 'S',
    price: 1280,
    fabric: '19 姆米桑蚕丝缎面',
    fitNote: '荡领设计，斜裁垂坠，裙长至大腿中部',
    description: '真丝缎面的流动光泽，3D 裙摆会随空气与惯性轻轻起伏；肩带可调节，同色内衬。',
    tags: ['晚宴', '度假'],
    modelUrl: asset('assets/garments/dress.glb'),
    garmentMeshUrl: asset('assets/garments/dress.glb'),
    modelPosition: [0, 0, 0],
    modelScale: [1, 1, 1],
    modelRotation: [0, 0, 0],
    animationPreset: 'dress-flow',
    skeletonBinding: {
      skeletonUrl: DEFAULT_MODEL.skeletonUrl,
      bones: ['Hips', 'Spine', 'Chest', 'Neck', 'LeftThigh', 'RightThigh'],
    },
    clothConfig: clothOf('dress', { windStrength: 1.15, stiffness: 0.62, gravity: 2.0, damping: 0.988, maxOffset: 0.2 }),
    poster: { position: { x: 0.494, y: 0.372 }, scale: { x: 0.9, y: 0.39 }, rotation: 0, overlayOpacity: 1 },
  },
  {
    id: 'cardigan',
    name: '燕麦色粗针开衫',
    nameEn: 'Oatmeal Cable Cardigan',
    category: '针织',
    image: asset('assets/garments/cardigan-cutout.webp'),
    cardImage: asset('assets/garments/cardigan-card.webp'),
    color: '#d9c3a0',
    colorName: '燕麦色',
    size: 'M',
    price: 890,
    fabric: '羊毛羊绒混纺粗针 · 7 针',
    fitNote: '宽松落肩，衣长盖过腰线，袖口罗纹收口',
    description: '立体绞花编织带来手作的温度，3D 版型更松弛，内搭白 T 或吊带都好看。',
    tags: ['日常', '秋冬'],
    modelUrl: asset('assets/garments/cardigan.glb'),
    garmentMeshUrl: asset('assets/garments/cardigan.glb'),
    modelPosition: [0, 0, 0],
    modelScale: [1, 1, 1],
    modelRotation: [0, 0, 0],
    animationPreset: 'knit-soft',
    skeletonBinding: {
      skeletonUrl: DEFAULT_MODEL.skeletonUrl,
      bones: ['Hips', 'Spine', 'Chest', 'Neck', 'LeftShoulder', 'RightShoulder', 'LeftUpperArm', 'RightUpperArm', 'LeftForeArm', 'RightForeArm', 'LeftThigh', 'RightThigh'],
    },
    clothConfig: clothOf('cardigan', { windStrength: 0.6, stiffness: 0.85, gravity: 2.4, maxOffset: 0.1 }),
    poster: { position: { x: 0.494, y: 0.33 }, scale: { x: 1.0, y: 0.34 }, rotation: 0, overlayOpacity: 1 },
  },
  {
    id: 'shirt',
    name: '白色府绸衬衫',
    nameEn: 'Crisp Poplin Shirt',
    category: '衬衫',
    image: asset('assets/garments/shirt-cutout.webp'),
    cardImage: asset('assets/garments/shirt-card.webp'),
    color: '#f1eee7',
    colorName: '本白',
    size: 'S',
    price: 620,
    fabric: '100% 长绒棉府绸 · 120 支',
    fitNote: '微宽松直身版型，袖口可卷，下摆弧形',
    description: '衣橱里的白衬衫永远不嫌多：挺括的府绸，3D 版型利落，下摆带轻微弹性回弹。',
    tags: ['通勤', '基础款'],
    modelUrl: asset('assets/garments/shirt.glb'),
    garmentMeshUrl: asset('assets/garments/shirt.glb'),
    modelPosition: [0, 0, 0],
    modelScale: [1, 1, 1],
    modelRotation: [0, 0, 0],
    animationPreset: 'shirt-crisp',
    skeletonBinding: {
      skeletonUrl: DEFAULT_MODEL.skeletonUrl,
      bones: ['Hips', 'Spine', 'Chest', 'Neck', 'LeftShoulder', 'RightShoulder', 'LeftUpperArm', 'RightUpperArm', 'LeftForeArm', 'RightForeArm', 'LeftThigh', 'RightThigh'],
    },
    clothConfig: clothOf('shirt', { windStrength: 0.7, stiffness: 0.8, gravity: 2.5, maxOffset: 0.11 }),
    poster: { position: { x: 0.494, y: 0.34 }, scale: { x: 1.0, y: 0.335 }, rotation: 0, overlayOpacity: 1 },
  },
];

const GARMENT_MAP = new Map(GARMENTS.map((g) => [g.id, g]));

export function getGarment(id: string | null | undefined): Garment | null {
  if (!id) return null;
  return GARMENT_MAP.get(id) ?? null;
}

export function garmentInput(garment: Garment): GarmentInput {
  return {
    garmentId: garment.id,
    image: garment.image,
    modelPosition: garment.poster.position,
    modelScale: garment.poster.scale,
    modelRotation: garment.poster.rotation,
    overlayOpacity: garment.poster.overlayOpacity,
  };
}
