import type { Model } from '../types';

const asset = (path: string) => `${import.meta.env.BASE_URL}${path}`;

/** 默认 3D 数字模特「林汐」。 */
export const DEFAULT_MODEL: Model = {
  id: 'model-linxi',
  name: '林汐',
  subtitle: '3D 数字模特 · 默认',
  preview: asset('assets/models/model-default-thumb.webp'),
  image: asset('assets/models/model-default.webp'),
  type: 'default',
  bodyRatio: 0.41,
  bodyBox: { x: 0.3, y: 0.045, w: 0.385, h: 0.94 },
  aspect: 0.5714,
  modelUrl: asset('assets/models/model-linxi.glb'),
  skeletonUrl: asset('assets/models/model-linxi.glb'),
  defaultCameraPosition: [0, 1.02, 4.35],
};

/** 示例真人照：没有照片时可以直接体验上传流程。 */
export const SAMPLE_PERSON_PATH = asset('assets/persons/sample-person.webp');
export const SAMPLE_PERSON_NAME = 'sample-person.webp';
