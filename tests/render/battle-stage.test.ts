import { describe, expect, it } from 'vitest';
import { AssetCache } from '../../src/render/AssetCache';
import { BattleStage } from '../../src/render/BattleStage';
import { cameraBasis } from '../../src/render/CameraRig';
import { clampCenter, stageLayout } from '../../src/render/stage-layout';
import type { StageView } from '../../src/ui/battle-model';
import { stageView } from '../../src/ui/battle-model';
import type { BattleState } from '../../src/core/combat/types';

const YAW = Math.PI / 4;
const battle = (over: Partial<BattleState> = {}): BattleState => ({
  encounterId: 'gap-nam-o', round: 1, phase: 'lap-lenh',
  slots: ['a', 'b', 'c'],
  fighters: {
    a: { speciesId: 'bo-den', level: 1, hp: 32, maxHp: 32, focus: 0 },
    b: { speciesId: 'nam-o', level: 1, hp: 0, maxHp: 30, focus: 1 },
    c: { speciesId: 'cu-la-ban', level: 1, hp: 30, maxHp: 36, focus: 0 },
  },
  enemy: { speciesId: 'nam-o', hp: 30, maxHp: 30, loopIndex: 1, playerDamagePct: 100, exposedPct: 100 },
  intent: { intentId: 'hat-bao-tu', targetSlot: 2 },
  ...over,
});

describe('T-114 stageLayout', () => {
  it('ba ô ta nằm ngang màn trái -> phải, địch ở phía xa, nhân vật sau đội, pet ta nhìn về địch', () => {
    const L = stageLayout({ x: 18, z: 9 }, YAW);
    const { right, forward } = cameraBasis(YAW);
    const along = (p: { x: number; z: number }, a: { x: number; z: number }): number => (p.x - 18) * a.x + (p.z - 9) * a.z;
    expect(along(L.slots[0], right)).toBeLessThan(along(L.slots[1], right));
    expect(along(L.slots[1], right)).toBeLessThan(along(L.slots[2], right));
    expect(along(L.slots[1], forward)).toBeLessThan(along(L.enemy, forward));
    expect(along(L.hero, forward)).toBeLessThan(along(L.slots[1], forward)); // sau đội
    expect(Math.sin(L.oursFacing)).toBeCloseTo(forward.x, 6);
    expect(Math.cos(L.oursFacing)).toBeCloseTo(forward.z, 6);
    expect(Math.sin(L.enemyFacing)).toBeCloseTo(-forward.x, 6);
  });
  it('clampCenter giữ tâm sân trong vùng', () => {
    expect(clampCenter({ x: 0, z: 100 }, { w: 30, d: 30 })).toEqual({ x: 5, z: 25 });
  });
});

describe('T-114 stageView', () => {
  it('phản ánh ô, gục, ô chọn và ô bị nhắm từ trạng thái trận', () => {
    const v = stageView(battle(), 'c', false);
    expect(v.slots.map((s) => s?.speciesId)).toEqual(['bo-den', 'nam-o', 'cu-la-ban']);
    expect(v.slots.map((s) => s?.down)).toEqual([false, true, false]);
    expect(v.activeSlot).toBe(2);
    expect(v.targetSlot).toBe(2);
    expect(stageView(battle(), 'c', true)).toMatchObject({ activeSlot: null, targetSlot: null });
  });
});

describe('T-114 BattleStage', () => {
  const view = (b: BattleState, active: string | null = 'a'): StageView => stageView(b, active, false);
  it('dựng ba pet và địch, đổi chỗ đổi đích, gục thì ngã, dispose trả sạch cache', () => {
    const cache = new AssetCache();
    const st = new BattleStage(cache, { x: 18, z: 9 }, YAW);
    st.setView(view(battle()));
    expect(st.info()).toMatchObject({ ours: 3, down: 1, enemy: true, ring: 0, mark: 2 });
    // Đổi chỗ ô trái và phải: sau đủ thời gian, pet a ở ô phải.
    st.setView(view(battle({ slots: ['c', 'b', 'a'] }), 'c'));
    for (let i = 0; i < 120; i++) st.update(0.016);
    const a = st.group.children.find((o) => o.children[0]?.name === 'pet:bo-den')!;
    expect(a.position.x).toBeCloseTo(st.slotPos(2).x, 3);
    expect(a.position.z).toBeCloseTo(st.slotPos(2).z, 3);
    st.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
  it('rời trận rồi vào lại không rò', () => {
    const cache = new AssetCache();
    for (let i = 0; i < 3; i++) {
      const st = new BattleStage(cache, { x: 10, z: 10 }, YAW);
      st.setView(view(battle()));
      st.update(0.1);
      st.dispose();
    }
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
});
