import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Box3, Vector3 } from 'three';
import { AssetCache } from '../../src/render/AssetCache';
import { BattleStage, HIT_SEC } from '../../src/render/BattleStage';
import { HeroView } from '../../src/render/HeroView';
import { MOTION, MOTION_POSES, GAIT_RATE, motionFrameAt, motionHitMs, motionTotalMs, poseAt, rigKindOf } from '../../src/render/motion-defs';
import type { MotionAction } from '../../src/render/motion-defs';
import { PetView } from '../../src/render/pets/PetView';
import { setStill } from '../../src/render/still';
import { stageView } from '../../src/ui/battle-model';
import type { BattleState } from '../../src/core/combat/types';

// T-124. Khung chuyển động T-104 B: số liệu khớp b-khung.json, động tác chạy theo ms, về đúng tư thế nghỉ, Ốc gục thụt vào vỏ.
interface Frame { name: string; ms: number }
interface Action { loop: boolean; totalMs: number; frames: Frame[]; hitFrame?: number; hitMs?: number }
interface Khung { characters: Record<string, { actions: Record<string, Action> }> }
const khung = JSON.parse(readFileSync('docs/art/proposals/T-104-khung-chuyen-dong/b-khung.json', 'utf8')) as Khung;
const ACTIONS: MotionAction[] = ['idle', 'di', 'danh', 'bi-danh', 'guc'];

describe('motion-defs khớp b-khung.json', () => {
  for (const [id, ch] of Object.entries(khung.characters)) {
    it(`${id}: ms từng khung, tổng, loop, khung chạm`, () => {
      for (const a of ACTIONS) {
        const s = ch.actions[a]!;
        expect(MOTION[a].frames, `${id}/${a}`).toEqual(s.frames.map((f) => f.ms));
        expect(motionTotalMs(a)).toBe(s.totalMs);
        expect(MOTION[a].loop).toBe(s.loop);
        expect(MOTION[a].hitFrame).toBe(s.hitFrame);
        if (s.hitMs !== undefined) expect(motionHitMs(a)).toBe(s.hitMs);
      }
    });
  }
  it('mỗi động tác một lần có đủ tư thế cho từng khung, ở cả ba loại khung xương', () => {
    for (const kind of ['hero', 'pet', 'oc'] as const) {
      for (const a of ['idle', 'danh', 'bi-danh', 'guc'] as const) expect(MOTION_POSES[kind][a], `${kind}/${a}`).toHaveLength(MOTION[a].frames.length);
    }
    expect(rigKindOf('nam')).toBe('hero');
    expect(rigKindOf('nu')).toBe('hero');
    expect(rigKindOf('oc-bac-thang')).toBe('oc');
    expect(rigKindOf('nam-o')).toBe('pet');
  });
  it('motionFrameAt: theo ms, lặp quay vòng, một lần giữ khung cuối và báo xong', () => {
    expect(motionFrameAt('danh', 0)).toEqual({ frame: 0, done: false });
    expect(motionFrameAt('danh', 139)).toEqual({ frame: 0, done: false });
    expect(motionFrameAt('danh', 140)).toEqual({ frame: 1, done: false }); // khung chạm
    expect(motionFrameAt('danh', 200)).toEqual({ frame: 2, done: false });
    expect(motionFrameAt('danh', 449)).toEqual({ frame: 3, done: false });
    expect(motionFrameAt('danh', 450)).toEqual({ frame: 3, done: true });
    expect(motionFrameAt('di', 480 + 150)).toEqual({ frame: 1, done: false });
    expect(motionFrameAt('idle', 1020 * 3 + 5).frame).toBe(0);
    expect(motionFrameAt('guc', 99999)).toEqual({ frame: 3, done: true });
  });
  it('nhịp đi: một vòng chân bằng 480 ms; khung chạm của sân trận lấy từ cùng dữ liệu', () => {
    expect(GAIT_RATE).toBeCloseTo((2 * Math.PI) / 0.48, 10);
    expect(HIT_SEC).toBeCloseTo(0.14, 10);
  });
});

const snapshot = (v: { group: { updateMatrixWorld(f: boolean): void; traverse(f: (o: { matrixWorld: { elements: number[] } }) => void): void } }): number[] => {
  const out: number[] = [];
  v.group.updateMatrixWorld(true);
  v.group.traverse((o) => out.push(...o.matrixWorld.elements));
  return out;
};

describe('PetView và HeroView chạy khung chuyển động', () => {
  it('pet: Đánh đổi tư thế theo ms rồi về đúng tư thế nghỉ; chạy theo thời gian không theo số khung hình', () => {
    for (const id of ['nam-o', 'bo-den', 'cu-la-ban', 'oc-bac-thang']) {
      const cache = new AssetCache();
      const a = new PetView(cache, id);
      a.update(0, 0, 1, 0.016, false);
      const rest = snapshot(a);
      a.play('danh');
      a.tick(0.01);
      expect(snapshot(a), id).not.toEqual(rest);
      a.tick(0.5);
      expect(a.action).toBeNull();
      expect(snapshot(a), id).toEqual(rest);
      // 450 ms chia 3 bước 150 ms hay 45 bước 10 ms đều dừng cùng lúc.
      const b = new PetView(cache, id);
      b.update(0, 0, 1, 0.016, false);
      b.play('danh');
      for (let i = 0; i < 44; i++) b.tick(0.01);
      expect(b.action).toBe('danh');
      b.tick(0.011);
      expect(b.action).toBeNull();
      a.dispose();
      b.dispose();
      expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    }
  });
  it('pet: Bị đánh lùi ra sau (ngược hướng nhìn); Gục giữ khung cuối tới khi bị bỏ', () => {
    const cache = new AssetCache();
    const v = new PetView(cache, 'nam-o');
    v.update(0, 0, 0, 0.016, false); // nhìn +z
    const z0 = new Box3().setFromObject(v.group).getCenter(new Vector3()).z;
    v.play('bi-danh');
    v.tick(0.2);
    const back = new Box3().setFromObject(v.group).getCenter(new Vector3());
    expect(back.z).toBeLessThan(z0 - 0.05);
    v.play('guc');
    v.tick(3);
    expect(v.action).toBe('guc');
    v.clearMotion();
    v.tick(0.016);
    expect(v.action).toBeNull();
    v.dispose();
  });
  it('Ốc gục thụt vào vỏ: thấp hơn, râu co lại, không lật ngang', () => {
    const cache = new AssetCache();
    const v = new PetView(cache, 'oc-bac-thang');
    v.update(0, 0, 0, 0.016, false);
    const h0 = new Box3().setFromObject(v.group).max.y;
    v.play('guc');
    v.tick(1);
    const box = new Box3().setFromObject(v.group);
    expect(box.max.y).toBeLessThan(h0 * 0.9);
    expect(box.max.y).toBeGreaterThan(h0 * 0.5); // không lật ngang (cao còn lại), không biến mất
    v.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
  it('nhân vật nam/nữ: Đánh vung tay, xong về đúng tư thế nghỉ; Gục nằm xuống và giữ', () => {
    for (const body of ['nam', 'nu'] as const) {
      const cache = new AssetCache();
      const v = new HeroView(cache, body);
      v.setFacing(0.7);
      v.update(0.016, false);
      const rest = snapshot(v);
      v.play('danh');
      v.update(0.15, false); // khung chạm
      expect(snapshot(v)).not.toEqual(rest);
      v.update(0.5, false);
      expect(v.action).toBeNull();
      expect(snapshot(v)).toEqual(rest);
      v.play('guc');
      v.update(1, false);
      expect(v.action).toBe('guc');
      expect(new Box3().setFromObject(v.group).max.y).toBeLessThan(0.9); // nằm xuống
      v.clearMotion();
      v.update(0.016, false);
      expect(snapshot(v)).toEqual(rest);
      v.dispose();
      expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
    }
  });
  it('idleBob nhún theo khung Đứng yên nhưng cờ still giữ nguyên tư thế nghỉ', () => {
    const cache = new AssetCache();
    const v = new HeroView(cache, 'nam');
    v.update(0.016, false);
    const rest = snapshot(v);
    v.idleBob = true;
    setStill(true);
    v.update(0.4, false);
    expect(snapshot(v)).toEqual(rest);
    setStill(false);
    v.update(0.0, false);
    v.update(0.4, false); // sang khung thứ hai của Đứng yên (squash)
    expect(snapshot(v)).not.toEqual(rest);
    v.idleBob = false;
    v.update(0.016, false);
    expect(snapshot(v)).toEqual(rest);
    v.dispose();
  });
  it('poseAt khung chạm của Đánh đẩy thân tới trước hơn khung dồn lực', () => {
    expect(poseAt('pet', 'danh', 0).fwd).toBeLessThan(0);
    expect(poseAt('pet', 'danh', motionHitMs('danh')).fwd).toBeGreaterThan(0.1);
  });
});

describe('BattleStage phát khung chuyển động theo sự kiện', () => {
  const battle: BattleState = {
    encounterId: 'gap-nam-o', round: 1, phase: 'lap-lenh', slots: ['a', null, null],
    fighters: { a: { speciesId: 'bo-den', level: 1, hp: 32, maxHp: 32, focus: 0 } },
    enemies: [null, { speciesId: 'nam-o', variant: 'thuong', hp: 30, maxHp: 30, loopIndex: 1, playerDamagePct: 100, exposedPct: 100, intent: { intentId: 'hat-bao-tu', targetSlot: 0 } }, null],
    spikes: { 0: 0, 1: 0, 2: 0 },
  } as unknown as BattleState;
  type Peek = { foes: Map<number, { ent: { view: PetView } }>; pets: Map<string, { view: PetView }> };
  it('pet đánh: Đánh ngay lúc bắt đầu, địch Bị đánh đúng khung chạm; pet gục thì Gục', () => {
    const cache = new AssetCache();
    const st = new BattleStage(cache, { x: 10, z: 10 }, Math.PI / 4);
    st.setView(stageView(battle, 'a', false));
    st.play([{ kind: 'pet-danh', enemySlot: 1, uid: 'a', slot: 0, via: 'danh-thuong', damage: 5, enemyHp: 25, focus: 0 }]);
    const peek = st as unknown as Peek;
    const pet = peek.pets.get('a')!.view;
    const enemy = peek.foes.get(1)!.ent.view;
    st.update(0.01);
    expect(pet.action).toBe('danh');
    expect(enemy.action).toBeNull();
    st.update(HIT_SEC);
    expect(enemy.action).toBe('bi-danh');
    st.update(1);
    expect(pet.action).toBeNull();
    expect(enemy.action).toBeNull();
    const down = { ...battle, fighters: { a: { ...battle.fighters.a!, hp: 0 } } } as BattleState;
    st.setView(stageView(down, 'a', false));
    st.update(0.05);
    expect(pet.action).toBe('guc');
    st.dispose();
    expect(cache.stats()).toEqual({ entries: 0, refs: 0 });
  });
});
