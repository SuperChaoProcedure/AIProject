/**
 * 由 tools/generate-assets.mjs 自动生成的 3D 服装网格元数据（请勿手改）。
 * 布料模拟器依赖这些拓扑信息定位衣片网格的顶点：顶点顺序 = row * columns + col（先躯干衣片、后装饰件）。
 */
export interface Garment3DMeta {
  meshName: string;
  rings: number;
  segments: number;
  /** 每行顶点数：闭口环绕 = segments，前中开口（门襟 / 开衫 / V 领）= segments + 1 */
  columns: number;
  /** 是否闭口环绕（false 表示前中开口，首尾两列不相连） */
  closed: boolean;
  /** 布料模拟从这一行（含）开始，之前的行为固定（肩部 / 胸口 / 腰带） */
  simStartRow: number;
  simStartY: number;
  hemY: number;
  topY: number;
  tubeVertexCount: number;
  vertexCount: number;
}

export const GARMENT_3D_META: Record<string, Garment3DMeta> = {
  "trench": {
    "meshName": "TrenchCoat",
    "rings": 36,
    "segments": 52,
    "columns": 53,
    "closed": false,
    "simStartRow": 25,
    "simStartY": 0.86,
    "hemY": 0.6,
    "topY": 1.455,
    "tubeVertexCount": 1908,
    "vertexCount": 5241
  },
  "dress": {
    "meshName": "SilkSlipDress",
    "rings": 38,
    "segments": 56,
    "columns": 56,
    "closed": true,
    "simStartRow": 13,
    "simStartY": 1.07,
    "hemY": 0.56,
    "topY": 1.368,
    "tubeVertexCount": 2128,
    "vertexCount": 2584
  },
  "cardigan": {
    "meshName": "CableCardigan",
    "rings": 32,
    "segments": 52,
    "columns": 53,
    "closed": false,
    "simStartRow": 28,
    "simStartY": 0.93,
    "hemY": 0.87,
    "topY": 1.45,
    "tubeVertexCount": 1696,
    "vertexCount": 4323
  },
  "shirt": {
    "meshName": "PoplinShirt",
    "rings": 34,
    "segments": 52,
    "columns": 53,
    "closed": false,
    "simStartRow": 30,
    "simStartY": 0.93,
    "hemY": 0.85,
    "topY": 1.478,
    "tubeVertexCount": 1802,
    "vertexCount": 4398
  }
};
