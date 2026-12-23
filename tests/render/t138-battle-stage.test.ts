import { PerspectiveCamera, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { createBattle, GAME_DATA } from '../../src/core/combat';
import type { BattleEvent, BattleState } from '../../src/core/combat';
import { AssetCache } from '../../src/render/AssetCache';
import { BattleStage } from '../../src/render/BattleStage';
import { BOSS_SCALE, stageLayout } from '../../src/render/stage-layout';
import { VfxLayer } from '../../src/render/Vfx';
import { stageView } from '../../src/ui/battle-model';

// T-138. Sân ba địch: bố cục đối xứng, vòng chọn ô, dấu nhắm theo ô, VFX diện rộng/Ô Gai/giáp, boss to.
const YAW = Math.PI / 4;
const pet = (uid: string, speciesId: string) => ({ uid, speciesId, level: 1, hp: GAME_DATA.species[speciesId]!.hpByLevel[0]! });
const made = (id: string): BattleState => {
  const r = createBattle(GAME_DATA.encounters[id]!, [pet('a', 'nam-o'), pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')], GAME_DATA);
  if (!r.ok) throw new Error(r.reason);
  return r.battle;
};
const cam = new PerspectiveCamera();
cam.updateMatrixWorld(true);
const rig = (id = 'hang-hanh-lang') => {
  const cache = new AssetCache();
  const vfx = new VfxLayer(cache, () => new Texture());
  const st = new BattleStage(cache, { x: 18, z: 9 }, YAW, vfx);
  const b = made(id);
  st.setView(stageView(b, 'a', false));
  return { cache, vfx, st, b };
};
const run = (st: BattleStage, vfx: VfxLayer, sec: number): void => {
  for (let t = 0; t < sec; t += 0.016) { st.update(0.016); vfx.update(0.016, cam, 0.057); }
};

describe('T-138 bố cục', () => {
  it('ba ô địch đối xứng ba ô ta; ô giữa trùng `enemy`', () => {
    const L = stageLayout({ x: 18, z: 9 }, YAW);
    expect(L.enemies[1]).toEqual(L.enemy);
    expect(L.enemies[0]).not.toEqual(L.enemies[2]);
    expect(BOSS_SCALE).toBeGreaterThanOrEqual(2);
  });
});

describe('T-138 sân ba địch', () => {
  it('dựng đúng ba địch, vòng chọn ô và dấu nhắm theo ô; dispose trả sạch cache', () => {
    const { cache, vfx, st, b } = rig();
    expect(st.info()).toMatchObject({ enemies: 3, enemiesDown: 0, pick: null, marks: [0, 1, 2], enemyScale: 1 });
    st.setView(stageView(b, 'a', false, 2));
    expect(st.info().pick).toBe(2);
    st.setView(stageView(b, 'a', true, 2));
    expect(st.info()).toMatchObject({ pick: null, marks: [] });
    const gone = { ...b, enemies: [b.enemies[0], null, b.enemies[2]] } as BattleState;
    st.setView(stageView(gone, 'a', false));
    expect(st.info().enemies).toBe(2);
    st.dispose();
    vfx.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
  it('hai đòn diện rộng cùng ô địch gộp một nhịp và phát dải diện rộng', () => {
    const { vfx, st } = rig();
    const ev: BattleEvent[] = [
      { kind: 'dich-chuan-bi', enemySlot: 1, intentId: 'bao-tu-gai' },
      { kind: 'dich-danh', enemySlot: 1, intentId: 'bao-tu-gai', uid: 'a', slot: 0, damage: 3, hp: 20 } as unknown as BattleEvent,
      { kind: 'dich-danh', enemySlot: 1, intentId: 'bao-tu-gai', uid: 'b', slot: 1, damage: 2, hp: 20 } as unknown as BattleEvent,
    ];
    st.play(ev);
    run(st, vfx, 1.5);
    expect(vfx.history().filter((id) => id === 'dien-rong' || id === 'dien-rong-phu').length).toBeGreaterThanOrEqual(2);
  });
  it('đòn diện rộng có phản đòn và pet gục xen giữa vẫn gộp một nhịp (mọi ô trúng cùng lúc)', () => {
    const { vfx, st } = rig();
    const dd = (uid: string, slot: number): BattleEvent => ({ kind: 'dich-danh', enemySlot: 1, intentId: 'bao-tu-gai', uid, slot, damage: 3, hp: 20 }) as unknown as BattleEvent;
    st.play([
      { kind: 'dich-chuan-bi', enemySlot: 1, intentId: 'bao-tu-gai' },
      dd('a', 0),
      { kind: 'phan-don', enemySlot: 1, uid: 'a', slot: 0, damage: 2, enemyHp: 10 },
      { kind: 'pet-guc', uid: 'a', slot: 0 },
      dd('b', 1),
      { kind: 'hieu-ung', enemySlot: 1, intentId: 'bao-tu-gai', effect: 'lo-diem-yeu', pct: 30 },
      dd('c', 2),
    ]);
    // Một đòn diện rộng = một cú lao của địch; bị tách thì địch lao nhiều lần.
    const beats = (st as unknown as { beats: Array<{ kind: string }> }).beats;
    expect(beats.filter((b) => b.kind === 'lunge').length).toBe(1);
    run(st, vfx, 1);
    expect(vfx.history().filter((id) => id === 'dien-rong' || id === 'dien-rong-phu').length).toBe(3);
  });
  it('phản đòn kéo boss qua ngưỡng giữa đòn diện rộng: vẫn một cú lao, đổi giai đoạn diễn sau nhịp gộp', () => {
    const { vfx, st } = rig();
    const dd = (uid: string, slot: number): BattleEvent => ({ kind: 'dich-danh', enemySlot: 1, intentId: 'bao-tu-gai', uid, slot, damage: 3, hp: 20 }) as unknown as BattleEvent;
    st.play([
      { kind: 'dich-chuan-bi', enemySlot: 1, intentId: 'bao-tu-gai' },
      dd('a', 0),
      { kind: 'phan-don', enemySlot: 1, uid: 'a', slot: 0, damage: 2, enemyHp: 10 },
      { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 } as unknown as BattleEvent,
      dd('b', 1),
      dd('c', 2),
    ]);
    const beats = (st as unknown as { beats: Array<{ kind: string }> }).beats;
    expect(beats.filter((b) => b.kind === 'lunge').length).toBe(1);
    run(st, vfx, 1.5);
    expect(vfx.history().filter((id) => id === 'dien-rong' || id === 'dien-rong-phu').length).toBe(3);
    expect(vfx.history()).toContain('boss-doi-giai-doan');
  });
  it('Ô Gai đặt thì giữ khóa gai tới khi hết, rồi gỡ và phát dải hết', () => {
    const { vfx, st } = rig();
    st.play([{ kind: 'o-gai-dat', enemySlot: 1, slot: 1, rounds: 2 }]);
    run(st, vfx, 1.5);
    expect(st.info().spikes).toEqual([1]);
    expect(vfx.heldKeys()).toContain('gai:1');
    st.play([{ kind: 'o-gai-het', slot: 1 }]);
    run(st, vfx, 1.5);
    expect(st.info().spikes).toEqual([]);
    expect(vfx.history()).toContain('o-gai-het');
  });
  it('tua nhanh giữ dải gai ở khung cuối; dispose gỡ hết khóa', () => {
    const { vfx, st, cache } = rig();
    st.play([{ kind: 'o-gai-dat', enemySlot: 1, slot: 0, rounds: 2 }, { kind: 'o-gai-dat', enemySlot: 1, slot: 2, rounds: 2 }]);
    st.fastForward();
    expect(vfx.heldKeys().sort()).toEqual(['gai:0', 'gai:2']);
    st.dispose();
    expect(vfx.heldKeys()).toEqual([]);
    vfx.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
});

describe('T-138 boss', () => {
  it('Mẹ Rễ Ngược to gấp 2 lần pet trở lên; mất giáp, vỡ giáp, đổi giai đoạn phát đúng dải', () => {
    const { vfx, st, b } = rig('hang-me-re');
    expect(st.info().enemyScale).toBeGreaterThanOrEqual(2);
    st.play([{ kind: 'mat-giap', enemySlot: 1, armor: 1 }, { kind: 'vo-giap', enemySlot: 1 }, { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 }]);
    run(st, vfx, 2);
    expect(vfx.history()).toEqual(expect.arrayContaining(['mat-giap', 'vo-giap', 'boss-doi-giai-doan']));
    st.setView(stageView({ ...b, enemies: [null, { ...b.enemies[1]!, armor: 0 }, null] } as BattleState, 'a', false));
    run(st, vfx, 0.2);
    st.dispose();
  });
});
