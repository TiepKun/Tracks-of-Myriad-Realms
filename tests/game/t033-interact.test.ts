import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import { commandFor, findInteractable } from '../../src/game/interact';

import type { FieldCtx } from '../../src/game/interact';
import type { TraceState } from '../../src/core/state/types';

const EMPTY_CTX: FieldCtx = { flags: [], pets: [], followerUid: null, followerVisible: false };
const MO_TRACE: TraceState = {
  id: 'san-cu-la-ban', speciesId: 'cu-la-ban', quality: 'mo', clueIds: ['cu-manh-moi-1', 'cu-manh-moi-2'],
  inspectedIds: [], encounterId: 'gap-cu-la-ban', status: 'dang-theo',
};

// T-033: chỉ vật có hành động mới hiện "E · …"; còn lại chỉ hiện tên.
describe('gợi ý tương tác', () => {
  for (const region of Object.values(REGIONS)) {
    for (const i of region.interactables) {
      it(`${region.id}/${i.id}: "E ·" chỉ khi có hành động`, () => {
        // Manh mối của dấu vết chỉ hiện khi đang theo dấu mờ (T-079): cấp ngữ cảnh có dấu mờ.
        const ctx = { ...EMPTY_CTX, flags: i.requiresFlags ?? [], traces: [MO_TRACE] }; // vật chỉ hiện khi có cờ (T-128)
        const f = findInteractable(region, { x: i.x, z: i.z }, [], undefined, ctx);
        expect(f).not.toBeNull();
        // T-137: Đài Lửa Tinh mở menu như bàn chăm; cổng tra theo vùng (cửa phòng hang còn khóa thì không có lệnh).
        const hasAction = commandFor(i, ctx, { region }) !== null || i.kind === 'encounter' || i.kind === 'care-bench' || i.kind === 'trace-shrine'
          || i.kind === 'brazier';
        expect(f!.interactable.id).toBe(i.id);
        expect(f!.hint.startsWith('E ·')).toBe(hasAction);
        expect(f!.hint.length).toBeGreaterThan(0);
      });
    }
  }
  it('NPC, bàn chăm và đài hiện gợi ý', () => {
    const tram = REGIONS['tram-giao-gioi']!;
    expect(findInteractable(tram, { x: 18, z: 17 })?.hint).toBe('E · Nói chuyện'); // T-040
    expect(findInteractable(tram, { x: 8, z: 22 })?.hint).toBe('E · Bàn chăm pet');
    expect(findInteractable(tram, { x: 23, z: 21 })?.hint).toBe('E · Dò vết');
  });
});

// T-081: Đài Quan Sát chỉ mời E khi Cú La Bàn đã có trong sổ (gọi đi theo) hoặc đang đi theo (Chỉ Cổng).
describe('Đài Quan Sát (T-081)', () => {
  const bai = REGIONS['bai-da-chi-phuong']!;
  const dai = bai.interactables.find((i) => i.id === 'dai-quan-sat')!;
  const cu = { uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false };
  const ctx = { flags: ['d03-ve-tram'], pets: [cu], followerUid: null, followerVisible: false };
  it('chưa có Cú: chỉ hiện tên, không lệnh', () => {
    const c = { ...ctx, pets: [] };
    expect(findInteractable(bai, { x: dai.x, z: dai.z }, [], undefined, c)?.hint).toBe('Đài Quan Sát');
    expect(commandFor(dai, c)).toBeNull();
  });
  it('Cú trong sổ chưa đi theo: Gọi Cú La Bàn (SetFollower)', () => {
    expect(findInteractable(bai, { x: dai.x, z: dai.z }, [], undefined, ctx)?.hint).toBe('E · Gọi Cú La Bàn');
    expect(commandFor(dai, ctx)).toEqual({ kind: 'SetFollower', uid: cu.uid });
  });
  it('Cú đang đi theo: Chỉ Cổng; có cờ rồi: chỉ hiện tên', () => {
    const c = { ...ctx, followerUid: cu.uid, followerVisible: true };
    expect(findInteractable(bai, { x: dai.x, z: dai.z }, [], undefined, c)?.hint).toBe('E · Chỉ Cổng');
    expect(commandFor(dai, c)).toEqual({ kind: 'UseFieldAbility', obstacleId: 'dai-quan-sat' });
    expect(findInteractable(bai, { x: dai.x, z: dai.z }, [], undefined, { ...c, flags: [...c.flags, 'chi-cong-xong'] })?.hint).toBe('Đài Quan Sát');
  });
});
