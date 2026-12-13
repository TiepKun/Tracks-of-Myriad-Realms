import { describe, expect, it } from 'vitest';
import { AssetCache } from '../../src/render/AssetCache';
import { BEAT_SEC, BattleStage, HIT_SEC, HURT_SEC } from '../../src/render/BattleStage';
import { cameraBasis } from '../../src/render/CameraRig';
import { clampCenter, stageLayout } from '../../src/render/stage-layout';
import type { StageView } from '../../src/game/stage-view';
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
  enemies: [null, { speciesId: 'nam-o', variant: 'thuong', hp: 30, maxHp: 30, loopIndex: 1, playerDamagePct: 100, exposedPct: 100, intent: { intentId: 'hat-bao-tu', targetSlot: 2 } }, null],
  spikes: { 0: 0, 1: 0, 2: 0 },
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

describe('T-129 gục sau cú đánh cuối, nháy trắng khung Bị đánh', () => {
  const dead = (): BattleState => battle({ enemies: [null, { speciesId: 'nam-o', variant: 'thuong', hp: 0, maxHp: 30, loopIndex: 1, playerDamagePct: 100, exposedPct: 100, intent: { intentId: 'hat-bao-tu', targetSlot: 2 } }, null] });
  const ev = [
    { kind: 'pet-danh', enemySlot: 1, uid: 'a', slot: 0, via: 'danh-thuong', damage: 30, enemyHp: 0, focus: 1 },
    { kind: 'dich-guc', enemySlot: 1 },
  ] as unknown as Parameters<BattleStage['play']>[0];
  const run = (st: BattleStage, from: number, to: number): void => {
    for (let t = from; t < to - 1e-9; t += 0.01) st.update(0.01);
  };

  it('địch hết HP chỉ gục sau khung chạm cộng khung Bị đánh; nháy trắng đúng đầu khung Bị đánh', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    st.play(ev);
    st.setView(stageView(dead(), 'a', false)); // bản chụp cuối vòng đã có địch gục
    expect(st.info().enemyDown).toBe(false);
    run(st, 0, HIT_SEC - 0.02);
    expect(st.info()).toMatchObject({ enemyDown: false, flashing: 0 });
    run(st, HIT_SEC - 0.02, HIT_SEC + 0.03);
    expect(st.info()).toMatchObject({ enemyDown: false, flashing: 1 }); // đang nháy
    run(st, HIT_SEC + 0.03, HIT_SEC + 0.1);
    expect(st.info()).toMatchObject({ enemyDown: false, flashing: 0 }); // hết nháy 60 ms, chưa gục
    run(st, HIT_SEC + 0.1, HIT_SEC + HURT_SEC - 0.03);
    expect(st.info().enemyDown).toBe(false);
    run(st, HIT_SEC + HURT_SEC - 0.03, HIT_SEC + HURT_SEC + 0.05);
    expect(st.info().enemyDown).toBe(true);
    st.dispose();
  });

  it('không có sự kiện phát (tải giữa trận) thì áp gục ngay', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(dead(), 'a', false));
    expect(st.info().enemyDown).toBe(true);
    st.dispose();
  });

  type Meshy = { isMesh?: boolean; material: unknown };
  const snapshot = (st: BattleStage): Map<Meshy, unknown> => {
    const m = new Map<Meshy, unknown>();
    st.group.traverse((o) => {
      const x = o as unknown as Meshy;
      if (x.isMesh) m.set(x, x.material);
    });
    return m;
  };
  const changed = (snap: Map<Meshy, unknown>): number => [...snap].filter(([m, mat]) => m.material !== mat).length;

  it('nháy không đổi số mesh và trả lại đúng vật liệu gốc khi hết nháy', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const snap = snapshot(st);
    st.play(ev);
    run(st, 0, HIT_SEC + 0.03);
    expect(snapshot(st).size).toBe(snap.size);
    expect(changed(snap)).toBeGreaterThan(0); // đang nháy: có mesh mang vật liệu nháy
    run(st, HIT_SEC + 0.03, 2);
    expect(st.info().flashing).toBe(0);
    expect(changed(snap)).toBe(0); // identity: đúng vật liệu gốc
    st.dispose();
    expect(changed(snap)).toBe(0);
  });

  it('dispose sân giữa lúc nháy trả đúng vật liệu gốc, không mesh nào giữ vật liệu nháy', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const snap = snapshot(st);
    st.play(ev);
    run(st, 0, HIT_SEC + 0.03);
    expect(st.info().flashing).toBe(1);
    expect(changed(snap)).toBeGreaterThan(0);
    st.dispose();
    expect(changed(snap)).toBe(0);
  });

  it('địch đánh hạ pet ta: pet-guc chỉ gục sau khung chạm cộng khung Bị đánh', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const downBefore = st.info().down;
    const hitEv = [
      { kind: 'dich-danh', enemySlot: 1, uid: 'a', slot: 0, damage: 32 },
      { kind: 'pet-guc', uid: 'a', slot: 0 },
    ] as unknown as Parameters<BattleStage['play']>[0];
    st.play(hitEv);
    const aDown = battle({ fighters: { ...battle().fighters, a: { speciesId: 'bo-den', level: 1, hp: 0, maxHp: 32, focus: 0 } } });
    st.setView(stageView(aDown, 'c', false));
    run(st, 0, HIT_SEC + HURT_SEC - 0.03);
    expect(st.info().down).toBe(downBefore);
    run(st, HIT_SEC + HURT_SEC - 0.03, HIT_SEC + HURT_SEC + 0.05);
    expect(st.info().down).toBe(downBefore + 1);
    st.dispose();
  });

  it('T-131: vòng chốt khi vòng trước còn diễn xếp hàng sau đuôi, không có đòn dở chạm địch sát lúc gục', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const round1 = [
      { kind: 'pet-danh', enemySlot: 1, uid: 'a', slot: 0, via: 'danh-thuong', damage: 5, enemyHp: 25, focus: 1 },
      { kind: 'pet-danh', enemySlot: 1, uid: 'c', slot: 2, via: 'danh-thuong', damage: 5, enemyHp: 20, focus: 1 },
    ] as unknown as Parameters<BattleStage['play']>[0];
    st.play(round1);
    run(st, 0, 0.5); // người chơi chốt vòng hai ngay khi giao diện đổi vòng
    st.play(ev);
    st.setView(stageView(dead(), 'a', false));
    const flashStarts: number[] = [];
    let downAt: number | null = null;
    let prevFlash = 0;
    for (let t = 0.5; t < 4 && downAt === null; t += 0.005) {
      st.update(0.005);
      const i = st.info();
      if (i.flashing > 0 && prevFlash === 0) flashStarts.push(t);
      prevFlash = i.flashing;
      if (i.enemyDown) downAt = t;
    }
    expect(downAt).not.toBeNull();
    // Ba đòn lên địch (hai của vòng trước, một của vòng sau) nối nhau cách một nhịp, đòn cuối là cú hạ gục.
    expect(flashStarts.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < flashStarts.length; i++) expect(flashStarts[i]! - flashStarts[i - 1]!).toBeGreaterThanOrEqual(BEAT_SEC - 0.02);
    // Từ cú chạm cuối tới lúc gục đủ khung Bị đánh.
    expect(downAt! - flashStarts[flashStarts.length - 1]!).toBeGreaterThanOrEqual(HURT_SEC - 0.02);
    st.dispose();
  });
});

describe('T-132 tua nhanh sân trận', () => {
  const dead = (): BattleState => battle({ enemies: [null, { speciesId: 'nam-o', variant: 'thuong', hp: 0, maxHp: 30, loopIndex: 1, playerDamagePct: 100, exposedPct: 100, intent: { intentId: 'hat-bao-tu', targetSlot: 2 } }, null] });
  const hit = (via = 'danh-thuong'): unknown => ({ kind: 'pet-danh', enemySlot: 1, uid: 'a', slot: 0, via, damage: 10, enemyHp: 20, focus: 1 });
  const round = (...e: unknown[]): Parameters<BattleStage['play']>[0] => e as unknown as Parameters<BattleStage['play']>[0];
  type Meshy = { isMesh?: boolean; material: unknown };
  const mats = (st: BattleStage): Map<Meshy, unknown> => {
    const m = new Map<Meshy, unknown>();
    st.group.traverse((o) => {
      const x = o as unknown as Meshy;
      if (x.isMesh) m.set(x, x.material);
    });
    return m;
  };

  it('sau tua: hết bận, không mesh giữ vật liệu nháy, địch gục ở khung cuối', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const orig = mats(st);
    st.play(round(hit(), hit(), { kind: 'dich-guc', enemySlot: 1 }));
    st.setView(stageView(dead(), 'a', false));
    st.update(HIT_SEC + 0.03); // giữa lúc nháy
    expect(st.busy).toBe(true);
    expect(st.info().flashing).toBeGreaterThan(0);
    st.fastForward();
    expect(st.busy).toBe(false);
    const i = st.info();
    expect(i).toMatchObject({ busy: false, flashing: 0, enemyDown: true });
    for (const [m, mat] of mats(st)) expect(orig.get(m) ?? mat).toBe(mat);
    st.dispose();
  });

  it('pet gục ở vòng cuối: đã nằm ở khung cuối sau tua', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle({ fighters: { ...battle().fighters, b: { speciesId: 'nam-o', level: 1, hp: 5, maxHp: 30, focus: 1 } } }), 'a', false));
    st.play(round({ kind: 'dich-danh', enemySlot: 1, intentId: 'hat-bao-tu', uid: 'b', slot: 1, power: 6, reductionPct: 0, damage: 5, hp: 0 }, { kind: 'pet-guc', uid: 'b', slot: 1 }));
    st.setView(stageView(battle(), 'a', false)); // b hp 0
    expect(st.info().down).toBe(0); // gục chờ tới cú đánh cuối
    st.fastForward();
    expect(st.info()).toMatchObject({ busy: false, down: 1, downSettled: 1 });
    st.dispose();
  });

  it('không phát beat hai lần: tua rồi chạy tiếp không sinh nháy hay VFX lại', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    st.play(round(hit(), hit()));
    st.fastForward();
    let flashes = 0;
    for (let i = 0; i < 100; i++) {
      st.update(0.02);
      flashes += st.info().flashing;
    }
    expect(flashes).toBe(0);
    expect(st.busy).toBe(false);
    st.fastForward(); // tua khi rảnh không làm gì
    expect(st.busy).toBe(false);
    st.dispose();
  });

  it('tua rồi xếp vòng mới: vòng mới bắt đầu ngay (không còn nợ hàng đợi)', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    st.play(round(hit(), hit(), hit()));
    st.fastForward();
    st.play(round(hit()));
    st.update(HIT_SEC + 0.03);
    expect(st.info().flashing).toBeGreaterThan(0); // đòn của vòng mới chạm sau ~HIT_SEC, không trễ thêm 1,8 s
    st.dispose();
  });
});
