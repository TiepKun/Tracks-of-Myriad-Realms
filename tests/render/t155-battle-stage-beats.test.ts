import { describe, expect, it } from 'vitest';
import { AssetCache } from '../../src/render/AssetCache';
import { BEAT_SEC, BattleStage, HIT_SEC, HURT_SEC } from '../../src/render/BattleStage';
import { stageView } from '../../src/ui/battle-model';
import type { BattleState } from '../../src/core/combat/types';

// T-155. Sân báo mốc beat: chỉ số sự kiện đã diễn trên sân, đúng lúc đòn chạm / gai mọc / gục, để HUD đổi theo nhịp sân.
const YAW = Math.PI / 4;
const battle = (): BattleState => ({
  encounterId: 'gap-nam-o', round: 1, phase: 'lap-lenh',
  slots: ['a', 'b', 'c'],
  fighters: {
    a: { speciesId: 'bo-den', level: 1, hp: 32, maxHp: 32, focus: 0 },
    b: { speciesId: 'nam-o', level: 1, hp: 30, maxHp: 30, focus: 1 },
    c: { speciesId: 'cu-la-ban', level: 1, hp: 30, maxHp: 36, focus: 0 },
  },
  enemies: [null, { speciesId: 'nam-o', variant: 'thuong', hp: 30, maxHp: 30, loopIndex: 1, playerDamagePct: 100, exposedPct: 100, intent: { intentId: 'hat-bao-tu', targetSlot: 2 } }, null],
  spikes: { 0: 0, 1: 0, 2: 0 },
});
type Ev = Parameters<BattleStage['play']>[0];
const round = (...e: unknown[]): Ev => e as unknown as Ev;
const hit = (uid = 'a', slot = 0, enemyHp = 20): unknown => ({ kind: 'pet-danh', enemySlot: 1, uid, slot, via: 'danh-thuong', damage: 10, enemyHp, focus: 1 });
const foeHit = (uid: string, slot: number, hp: number, intentId = 'hat-bao-tu'): unknown => ({ kind: 'dich-danh', enemySlot: 1, intentId, uid, slot, power: 6, reductionPct: 0, damage: 5, hp });

/** Chạy sân theo bước 10 ms, ghi (giờ sân, chỉ số) mỗi lần sân báo mốc; dừng khi sân hết bận. */
function record(st: BattleStage, events: Ev, maxSec = 8): { log: Array<{ t: number; i: number }>; idleAt: number } {
  const log: Array<{ t: number; i: number }> = [];
  let t = 0;
  st.play(events, (idx) => { for (const i of idx) log.push({ t, i }); });
  let idleAt = -1;
  for (; t < maxSec; t += 0.01) {
    st.update(0.01);
    if (!st.busy) { idleAt = t; break; }
  }
  return { log, idleAt };
}
const at = (log: Array<{ t: number; i: number }>, i: number): number => log.find((x) => x.i === i)?.t ?? NaN;

describe('T-155 sân báo mốc beat', () => {
  it('đòn ta: mốc ở khung chạm (không phải lúc chốt); địch gục: mốc sau khung Bị đánh', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const { log, idleAt } = record(st, round(hit('a', 0, 20), hit('c', 2, 0), { kind: 'dich-guc', enemySlot: 1 }, { kind: 'thang' }));
    expect(log.map((x) => x.i).sort()).toEqual([0, 1, 2, 3]); // mỗi sự kiện đúng một lần
    expect(at(log, 0)).toBeGreaterThanOrEqual(HIT_SEC - 0.011);
    expect(at(log, 0)).toBeLessThan(HIT_SEC + 0.03);
    expect(at(log, 1)).toBeGreaterThanOrEqual(BEAT_SEC + HIT_SEC - 0.011);
    expect(at(log, 2)).toBeGreaterThanOrEqual(BEAT_SEC + HIT_SEC + HURT_SEC - 0.011);
    expect(at(log, 3)).toBeGreaterThanOrEqual(at(log, 2)); // sự kiện không có beat theo mốc của sự kiện trước
    // Mốc báo theo thứ tự thời gian, và hết trước khi sân hết bận.
    for (let k = 1; k < log.length; k++) expect(log[k]!.t).toBeGreaterThanOrEqual(log[k - 1]!.t);
    expect(idleAt).toBeGreaterThanOrEqual(log[log.length - 1]!.t);
    st.dispose();
  });

  it('đòn diện rộng có pet gục xen giữa: mọi ô trúng cùng một mốc, gục báo sau', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const { log } = record(st, round(foeHit('a', 0, 0, 'bao-tu-gai'), { kind: 'pet-guc', uid: 'a', slot: 0 }, foeHit('b', 1, 20, 'bao-tu-gai'), foeHit('c', 2, 20, 'bao-tu-gai')));
    expect(at(log, 0)).toBeCloseTo(at(log, 2), 5);
    expect(at(log, 0)).toBeCloseTo(at(log, 3), 5);
    expect(at(log, 1)).toBeGreaterThanOrEqual(at(log, 0) + HURT_SEC - 0.011);
    st.dispose();
  });

  it('đổi chỗ (không có beat riêng) báo ngay đầu vòng; Ô Gai mọc báo ở khung chạm của đòn đặt gai', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const { log } = record(st, round(
      { kind: 'doi-cho', initiatorUid: 'a', partnerUid: 'b', fromSlot: 0, toSlot: 1 },
      hit('c', 2, 20),
      { kind: 'o-gai-dat', enemySlot: 1, slot: 0, rounds: 2 },
      { kind: 'o-gai-dat', enemySlot: 1, slot: 1, rounds: 2 },
    ));
    expect(at(log, 0)).toBeLessThan(0.02);
    expect(at(log, 2)).toBeGreaterThanOrEqual(BEAT_SEC + HIT_SEC - 0.011);
    expect(at(log, 3)).toBeCloseTo(at(log, 2), 5);
    st.dispose();
  });

  it('tua nhanh báo hết các mốc còn lại ngay, mỗi mốc một lần', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    const seen: number[] = [];
    st.play(round(hit(), hit(), hit(), { kind: 'dich-guc', enemySlot: 1 }), (idx) => seen.push(...idx));
    st.update(HIT_SEC + 0.02);
    expect(seen).toEqual([0]);
    st.fastForward();
    expect(seen.sort()).toEqual([0, 1, 2, 3]);
    for (let k = 0; k < 50; k++) st.update(0.05);
    expect(seen).toHaveLength(4);
    st.dispose();
  });

  it('vòng xếp hàng sau vòng còn diễn: mốc vòng sau tính từ đuôi hàng đợi', () => {
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, YAW);
    st.setView(stageView(battle(), 'a', false));
    st.play(round(hit(), hit()));
    let t = 0;
    let first = NaN;
    st.play(round(hit()), () => { if (Number.isNaN(first)) first = t; });
    for (; t < 4 && Number.isNaN(first); t += 0.01) st.update(0.01);
    expect(first).toBeGreaterThanOrEqual(2 * BEAT_SEC + HIT_SEC - 0.011);
    st.dispose();
  });
});
