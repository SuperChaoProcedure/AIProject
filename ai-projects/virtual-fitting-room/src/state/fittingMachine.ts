/**
 * 试穿状态机（纯函数 reducer）。
 *
 *   idle ──PICK_UP──▶ dragging ──ENTER_ZONE──▶ near-model
 *     ▲                  │  ▲                     │
 *     │                  │  └────LEAVE_ZONE───────┘
 *     │                  │
 *     │            DROP_OUTSIDE（回到 idle / worn）
 *     │                                        DROP_IN_ZONE / FIT_DIRECT
 *     │                                                ▼
 *     └──── RESET ◀── worn ◀──FITTING_DONE(token)── fitting ──FITTING_FAIL(token)──▶ error
 *
 * 关键约束：
 * - 每次进入 fitting 都会自增 fittingToken；FITTING_DONE / FITTING_FAIL 必须携带匹配的 token，
 *   所以快速连续拖拽时，旧动画迟到的完成回调会被直接忽略，不会覆盖新状态。
 * - 任何阶段都可以 PICK_UP 重新开始拖拽（包括 fitting 中途），旧动画随即作废。
 * - wornGarmentId 只在 FITTING_DONE 时才切换到新衣服；试穿失败时仍保留原来那件。
 */
import type { ModelType } from '../types';

export type FittingPhase = 'idle' | 'dragging' | 'near-model' | 'fitting' | 'worn' | 'error';

export interface FittingState {
  phase: FittingPhase;
  /** 正在拖拽 / 正在试穿的衣服 */
  dragGarmentId: string | null;
  /** 当前穿在模特身上的衣服 */
  wornGarmentId: string | null;
  /** 每次开始试穿 +1，用来丢弃过期的动画回调 */
  fittingToken: number;
  /** 穿过又换下的衣服栈（null 表示「没穿」），用于撤销 */
  history: (string | null)[];
  error: string | null;
  lastFailedGarmentId: string | null;
  /** 试穿时使用的模特类型，切换真人/默认模特时记录，避免状态错乱 */
  wornModelType: ModelType;
}

export type FittingEvent =
  | { type: 'PICK_UP'; garmentId: string }
  | { type: 'ENTER_ZONE' }
  | { type: 'LEAVE_ZONE' }
  | { type: 'DROP_OUTSIDE' }
  | { type: 'DROP_IN_ZONE'; garmentId: string }
  | { type: 'FIT_DIRECT'; garmentId: string }
  | { type: 'FITTING_DONE'; token: number }
  | { type: 'FITTING_FAIL'; token: number; message: string }
  | { type: 'RETRY_FIT' }
  | { type: 'CLEAR_ERROR' }
  | { type: 'UNDO' }
  | { type: 'RESET' }
  | { type: 'SET_MODEL_TYPE'; modelType: ModelType };

export const initialFittingState: FittingState = {
  phase: 'idle',
  dragGarmentId: null,
  wornGarmentId: null,
  fittingToken: 0,
  history: [],
  error: null,
  lastFailedGarmentId: null,
  wornModelType: 'default',
};

function restingPhase(wornGarmentId: string | null): FittingPhase {
  return wornGarmentId ? 'worn' : 'idle';
}

export function fittingReducer(state: FittingState, event: FittingEvent): FittingState {
  switch (event.type) {
    case 'PICK_UP': {
      // 任何阶段都可以重新拿起一件衣服；token 自增让进行中的试穿动画作废
      return {
        ...state,
        phase: 'dragging',
        dragGarmentId: event.garmentId,
        fittingToken: state.fittingToken + 1,
        error: null,
      };
    }
    case 'ENTER_ZONE': {
      if (state.phase !== 'dragging') return state;
      return { ...state, phase: 'near-model' };
    }
    case 'LEAVE_ZONE': {
      if (state.phase !== 'near-model') return state;
      return { ...state, phase: 'dragging' };
    }
    case 'DROP_OUTSIDE': {
      if (state.phase !== 'dragging' && state.phase !== 'near-model') return state;
      return {
        ...state,
        phase: restingPhase(state.wornGarmentId),
        dragGarmentId: null,
      };
    }
    case 'DROP_IN_ZONE':
    case 'FIT_DIRECT': {
      const garmentId = event.garmentId;
      if (!garmentId) return state;
      // 直接试穿一件已经穿在身上的衣服：只把状态归位到 worn，不重播动画
      if (event.type === 'FIT_DIRECT' && state.wornGarmentId === garmentId && (state.phase === 'worn' || state.phase === 'idle')) {
        return { ...state, phase: 'worn', dragGarmentId: garmentId, error: null };
      }
      const history = [...state.history, state.wornGarmentId];
      if (history.length > 20) history.splice(0, history.length - 20);
      return {
        ...state,
        phase: 'fitting',
        dragGarmentId: garmentId,
        fittingToken: state.fittingToken + 1,
        history,
        error: null,
        lastFailedGarmentId: null,
      };
    }
    case 'FITTING_DONE': {
      if (state.phase !== 'fitting' || event.token !== state.fittingToken) return state;
      return {
        ...state,
        phase: 'worn',
        wornGarmentId: state.dragGarmentId,
        dragGarmentId: state.dragGarmentId,
        error: null,
        lastFailedGarmentId: null,
      };
    }
    case 'FITTING_FAIL': {
      if (state.phase !== 'fitting' || event.token !== state.fittingToken) return state;
      return {
        ...state,
        phase: 'error',
        error: event.message,
        lastFailedGarmentId: state.dragGarmentId,
      };
    }
    case 'RETRY_FIT': {
      if (state.phase !== 'error' || !state.lastFailedGarmentId) return state;
      return {
        ...state,
        phase: 'fitting',
        dragGarmentId: state.lastFailedGarmentId,
        fittingToken: state.fittingToken + 1,
        error: null,
      };
    }
    case 'CLEAR_ERROR': {
      if (state.phase !== 'error') return state;
      return {
        ...state,
        phase: restingPhase(state.wornGarmentId),
        dragGarmentId: state.wornGarmentId,
        error: null,
        lastFailedGarmentId: null,
      };
    }
    case 'UNDO': {
      if (!state.history.length) return state;
      const history = state.history.slice(0, -1);
      const prev = state.history[state.history.length - 1] ?? null;
      return {
        ...state,
        phase: restingPhase(prev),
        wornGarmentId: prev,
        dragGarmentId: prev,
        history,
        error: null,
        lastFailedGarmentId: null,
        fittingToken: state.fittingToken + 1,
      };
    }
    case 'RESET': {
      return {
        ...initialFittingState,
        fittingToken: state.fittingToken + 1,
        wornModelType: state.wornModelType,
      };
    }
    case 'SET_MODEL_TYPE': {
      if (state.wornModelType === event.modelType) return state;
      return { ...state, wornModelType: event.modelType };
    }
    default:
      return state;
  }
}

/** 状态机阶段对应的界面文案。 */
export const PHASE_LABEL: Record<FittingPhase, string> = {
  idle: '待试穿',
  dragging: '拖拽中',
  'near-model': '松手即可上身',
  fitting: '正在贴合…',
  worn: '已上身',
  error: '试穿异常',
};
