import { describe, expect, it } from 'vitest';
import { fittingReducer, initialFittingState, type FittingState } from '../src/state/fittingMachine';

const dragToZone = (state: FittingState, garmentId: string): FittingState => {
  let s = fittingReducer(state, { type: 'PICK_UP', garmentId });
  s = fittingReducer(s, { type: 'ENTER_ZONE' });
  return s;
};

describe('fittingMachine', () => {
  it('完整走一遍：idle → dragging → near-model → fitting → worn', () => {
    let s = initialFittingState;
    s = fittingReducer(s, { type: 'PICK_UP', garmentId: 'trench' });
    expect(s.phase).toBe('dragging');
    expect(s.dragGarmentId).toBe('trench');

    s = fittingReducer(s, { type: 'ENTER_ZONE' });
    expect(s.phase).toBe('near-model');

    s = fittingReducer(s, { type: 'DROP_IN_ZONE', garmentId: 'trench' });
    expect(s.phase).toBe('fitting');
    expect(s.wornGarmentId).toBeNull();
    const token = s.fittingToken;

    // 过期的 token 不会生效
    s = fittingReducer(s, { type: 'FITTING_DONE', token: token - 1 });
    expect(s.phase).toBe('fitting');

    s = fittingReducer(s, { type: 'FITTING_DONE', token });
    expect(s.phase).toBe('worn');
    expect(s.wornGarmentId).toBe('trench');
    expect(s.history).toEqual([null]);
  });

  it('松手在区域外：回到原状态（没穿回 idle，穿过回 worn）', () => {
    let s = dragToZone(initialFittingState, 'dress');
    s = fittingReducer(s, { type: 'LEAVE_ZONE' });
    expect(s.phase).toBe('dragging');
    s = fittingReducer(s, { type: 'DROP_OUTSIDE' });
    expect(s.phase).toBe('idle');
    expect(s.dragGarmentId).toBeNull();

    let worn = fittingReducer(initialFittingState, { type: 'FIT_DIRECT', garmentId: 'dress' });
    worn = fittingReducer(worn, { type: 'FITTING_DONE', token: worn.fittingToken });
    expect(worn.phase).toBe('worn');

    let s2 = fittingReducer(worn, { type: 'PICK_UP', garmentId: 'shirt' });
    s2 = fittingReducer(s2, { type: 'DROP_OUTSIDE' });
    expect(s2.phase).toBe('worn');
    expect(s2.wornGarmentId).toBe('dress');
    expect(s2.dragGarmentId).toBeNull();
  });

  it('快速连续操作：fitting 途中换一件，旧动画的完成回调被忽略', () => {
    let s = fittingReducer(initialFittingState, { type: 'DROP_IN_ZONE', garmentId: 'trench' });
    const firstToken = s.fittingToken;
    expect(s.phase).toBe('fitting');

    // 还在试穿中，用户又抓起另一件
    s = fittingReducer(s, { type: 'PICK_UP', garmentId: 'shirt' });
    expect(s.phase).toBe('dragging');
    expect(s.dragGarmentId).toBe('shirt');

    // 第一件衣服的动画这时才回调完成 —— 必须被忽略
    const stale = fittingReducer(s, { type: 'FITTING_DONE', token: firstToken });
    expect(stale).toBe(s);

    // 第二件正常放上去
    s = fittingReducer(s, { type: 'ENTER_ZONE' });
    s = fittingReducer(s, { type: 'DROP_IN_ZONE', garmentId: 'shirt' });
    const secondToken = s.fittingToken;
    expect(secondToken).toBeGreaterThan(firstToken);

    // 旧 token 仍然无效，新 token 生效
    s = fittingReducer(s, { type: 'FITTING_DONE', token: firstToken });
    expect(s.phase).toBe('fitting');
    s = fittingReducer(s, { type: 'FITTING_DONE', token: secondToken });
    expect(s.phase).toBe('worn');
    expect(s.wornGarmentId).toBe('shirt');
    // 第一件从未真正穿上，历史里两次都是「没穿」
    expect(s.history).toEqual([null, null]);
  });

  it('试穿失败：保留原来那件，进入 error；重试后恢复 fitting', () => {
    let s = fittingReducer(initialFittingState, { type: 'FIT_DIRECT', garmentId: 'dress' });
    s = fittingReducer(s, { type: 'FITTING_DONE', token: s.fittingToken });

    s = fittingReducer(s, { type: 'DROP_IN_ZONE', garmentId: 'cardigan' });
    const token = s.fittingToken;
    s = fittingReducer(s, { type: 'FITTING_FAIL', token, message: '素材加载失败' });
    expect(s.phase).toBe('error');
    expect(s.error).toBe('素材加载失败');
    expect(s.wornGarmentId).toBe('dress');
    expect(s.lastFailedGarmentId).toBe('cardigan');

    s = fittingReducer(s, { type: 'RETRY_FIT' });
    expect(s.phase).toBe('fitting');
    expect(s.fittingToken).toBeGreaterThan(token);
    s = fittingReducer(s, { type: 'FITTING_DONE', token: s.fittingToken });
    expect(s.phase).toBe('worn');
    expect(s.wornGarmentId).toBe('cardigan');
  });

  it('关闭错误提示回到原来穿着的状态', () => {
    let s = fittingReducer(initialFittingState, { type: 'DROP_IN_ZONE', garmentId: 'trench' });
    s = fittingReducer(s, { type: 'FITTING_FAIL', token: s.fittingToken, message: 'x' });
    expect(s.phase).toBe('error');
    s = fittingReducer(s, { type: 'CLEAR_ERROR' });
    expect(s.phase).toBe('idle');
    expect(s.error).toBeNull();
  });

  it('撤销：依次回到上一套，最后回到没穿衣服', () => {
    let s = fittingReducer(initialFittingState, { type: 'FIT_DIRECT', garmentId: 'trench' });
    s = fittingReducer(s, { type: 'FITTING_DONE', token: s.fittingToken });
    s = fittingReducer(s, { type: 'FIT_DIRECT', garmentId: 'dress' });
    s = fittingReducer(s, { type: 'FITTING_DONE', token: s.fittingToken });
    expect(s.wornGarmentId).toBe('dress');
    expect(s.history).toEqual([null, 'trench']);

    s = fittingReducer(s, { type: 'UNDO' });
    expect(s.wornGarmentId).toBe('trench');
    expect(s.phase).toBe('worn');

    s = fittingReducer(s, { type: 'UNDO' });
    expect(s.wornGarmentId).toBeNull();
    expect(s.phase).toBe('idle');

    // 没有历史时再撤销是空操作
    const same = fittingReducer(s, { type: 'UNDO' });
    expect(same).toBe(s);
  });

  it('重复点同一件已穿上的衣服：直接归位，不重播动画', () => {
    let s = fittingReducer(initialFittingState, { type: 'FIT_DIRECT', garmentId: 'shirt' });
    s = fittingReducer(s, { type: 'FITTING_DONE', token: s.fittingToken });
    const token = s.fittingToken;
    const again = fittingReducer(s, { type: 'FIT_DIRECT', garmentId: 'shirt' });
    expect(again.phase).toBe('worn');
    expect(again.fittingToken).toBe(token);
  });

  it('重置清空穿着、历史与错误', () => {
    let s = fittingReducer(initialFittingState, { type: 'FIT_DIRECT', garmentId: 'trench' });
    s = fittingReducer(s, { type: 'FITTING_DONE', token: s.fittingToken });
    s = fittingReducer(s, { type: 'RESET' });
    expect(s.phase).toBe('idle');
    expect(s.wornGarmentId).toBeNull();
    expect(s.history).toEqual([]);
    expect(s.error).toBeNull();
  });
});
