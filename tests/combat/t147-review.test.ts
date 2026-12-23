import { describe, expect, it } from 'vitest';
import { announceIntent, createBattle } from '../../src/core/combat';
import type { BattleEvent, BattleState, GameData } from '../../src/core/combat';
import type { EncounterDef } from '../../src/core/data/types';
import { ATK, GUARD, data as GAME, foe, ok, pet, plan, resolveFrozen, start, withFoe } from './util';

// T-147 · sửa theo review T-135: G2 (vỡ giáp cùng vòng đổi giai đoạn, M6 §3.7) và G3 (Ô Gai một ô khóa đúng ô, M6 §3.5).

const kinds = (events: readonly BattleEvent[]): string[] => events.map((e) => e.kind);

describe('T-147 G2 · vỡ giáp và đổi giai đoạn trong cùng một vòng: đổi giai đoạn thắng', () => {
  /** Boss Mẹ Rễ Ngược ở trạng thái dựng tay: HP và giáp theo `patch`, `maxHp` 120 để ngưỡng 50% là 60. */
  const boss = (party: Parameters<typeof start>[1], patch: Partial<Parameters<typeof withFoe>[1]>): BattleState =>
    withFoe(start('hang-me-re', party), { maxHp: 120, ...patch });

  it('một đòn khắc hệ vừa vỡ giáp vừa qua ngưỡng 50%: không choáng, giáp về 2, ý định kế là quet-re, vẫn ×150 hai vòng', () => {
    const b = boss([pet('a', 'nam-o'), null, null], { hp: 65, armor: 1 });
    const r = ok(resolveFrozen(b, plan(1, { a: ATK })));
    // Nấm Ô 6 × 150% (khắc Đá) = 9 → HP 56 ≤ 60.
    expect(r.events.slice(0, 4)).toEqual([
      expect.objectContaining({ kind: 'pet-danh', damage: 9, enemyHp: 56, elementCounter: true }),
      { kind: 'mat-giap', enemySlot: 1, armor: 0 },
      { kind: 'vo-giap', enemySlot: 1 },
      { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 },
    ]);
    const e = foe(r.battle);
    expect(e).toMatchObject({ phase: 2, armor: 2, loopIndex: 0, exposedPct: 150, exposedRounds: 2 });
    expect(e.intent.intentId).toBe('quet-re');
    expect(e.intent.intentId).not.toBe('choang');
    expect(r.events.at(-1)).toMatchObject({ kind: 'y-dinh-moi', enemySlot: 1, round: 2, intentId: 'quet-re', loopIndex: 0 });

    // Vòng 2: boss ra Quét Rễ (không choáng); đòn của người chơi ×150 (lộ) rồi ×150 (khắc hệ): 6 → 9 → 13.
    const r2 = ok(resolveFrozen(r.battle, plan(2, { a: ATK })));
    expect(r2.events.some((x) => x.kind === 'dich-choang')).toBe(false);
    expect(r2.events.find((x) => x.kind === 'pet-danh')).toMatchObject({ damage: 13 });
    expect(r2.events.some((x) => x.kind === 'dich-danh' && x.intentId === 'quet-re')).toBe(true);
    expect(foe(r2.battle)).toMatchObject({ exposedPct: 150, exposedRounds: 1 });
    // Vòng 3: vòng lộ thứ hai; vòng 4 hết lộ.
    const r3 = ok(resolveFrozen(r2.battle, plan(3, { a: GUARD })));
    expect(foe(r3.battle)).toMatchObject({ exposedPct: 100, exposedRounds: 0 });
  });

  it('vỡ giáp ở đòn trước, đổi giai đoạn ở đòn sau cùng vòng (đòn không khắc hệ): vẫn không choáng', () => {
    const b = boss([pet('a', 'nam-o'), pet('b', 'cu-la-ban'), null], { hp: 70, armor: 1 });
    // a: 9 → 61, vỡ giáp; b (Dị Tinh, không khắc Đá): 8 → 53 ≤ 60 → đổi giai đoạn, giáp hồi 2.
    const r = ok(resolveFrozen(b, plan(1, { a: ATK, b: ATK })));
    expect(kinds(r.events).slice(0, 5)).toEqual(['pet-danh', 'mat-giap', 'vo-giap', 'pet-danh', 'doi-giai-doan']);
    expect(foe(r.battle)).toMatchObject({ phase: 2, armor: 2, exposedRounds: 2, exposedPct: 150 });
    expect(foe(r.battle).intent.intentId).toBe('quet-re');
  });

  // T-154 (PM chốt cách 2, M6 §3.7): vòng có đổi giai đoạn luôn kết thúc với giáp đầy (giá trị khai báo), kể cả khi đòn
  // khắc hệ sau lúc đổi đã trừ hay làm vỡ giáp. Không choáng; phần ×150 trong 2 vòng của lần vỡ vẫn giữ.
  it('đổi giai đoạn trước rồi vỡ giáp sau trong cùng vòng (ba pet khắc hệ): không choáng, cuối vòng giáp đặt lại về 2', () => {
    const b = boss([pet('a', 'nam-o'), pet('b', 'nam-o'), pet('c', 'nam-o')], { hp: 64, armor: 2 });
    const r = ok(resolveFrozen(b, plan(1, { a: ATK, b: ATK, c: ATK })));
    expect(kinds(r.events).slice(0, 8)).toEqual([
      'pet-danh', 'mat-giap', 'doi-giai-doan', // a: 64 → 55, giáp 1, đổi giai đoạn, giáp hồi 2
      'pet-danh', 'mat-giap', // b: giáp 1
      'pet-danh', 'mat-giap', 'vo-giap', // c: giáp 0, vỡ
    ]);
    expect(foe(r.battle)).toMatchObject({ phase: 2, armor: 2, exposedRounds: 2, exposedPct: 150 });
    expect(foe(r.battle).intent.intentId).toBe('quet-re');
    expect(r.events.some((e) => e.kind === 'dich-choang')).toBe(false);

    // Vòng 2: boss ra Quét Rễ (không choáng), đòn khắc hệ lại trừ giáp từ 2 (giáp không kẹt ở 0 suốt giai đoạn 2).
    const r2 = ok(resolveFrozen(r.battle, plan(2, { a: ATK, b: GUARD, c: GUARD })));
    expect(r2.events.some((e) => e.kind === 'dich-choang')).toBe(false);
    expect(r2.events.find((e) => e.kind === 'mat-giap')).toMatchObject({ armor: 1 });
    expect(foe(r2.battle)).toMatchObject({ armor: 1, exposedRounds: 1, exposedPct: 150 });
  });

  it('đổi giai đoạn rồi mất một mảnh (chưa vỡ) trong cùng vòng: cuối vòng giáp vẫn 2, không lộ thêm', () => {
    const b = boss([pet('a', 'nam-o'), pet('b', 'nam-o'), null], { hp: 64, armor: 2 });
    const r = ok(resolveFrozen(b, plan(1, { a: ATK, b: ATK })));
    expect(kinds(r.events).slice(0, 5)).toEqual(['pet-danh', 'mat-giap', 'doi-giai-doan', 'pet-danh', 'mat-giap']);
    expect(foe(r.battle)).toMatchObject({ phase: 2, armor: 2, exposedRounds: 0, exposedPct: 100 });
    expect(foe(r.battle).intent.intentId).toBe('quet-re');
  });

  it('không đổi giai đoạn thì vỡ giáp vẫn choáng như cũ', () => {
    const b = boss([pet('a', 'nam-o'), null, null], { hp: 100, armor: 1 });
    const r = ok(resolveFrozen(b, plan(1, { a: ATK })));
    expect(foe(r.battle).intent).toEqual({ intentId: 'choang', targetSlot: null });
    expect(foe(r.battle).phase).toBe(1);
  });
});

describe('T-147 G3 · Ô Gai một ô khóa đúng ô ưu tiên kể cả ô trống hoặc pet đã gục', () => {
  it('announceIntent: Ô Gai một ô giữ preferSlot; ý định thường vẫn đổi sang ô còn HP đầu tiên', () => {
    const b = start('hang-loi-gai', [null, pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]);
    expect(announceIntent(b.slots, b.fighters, GAME.intents['gai-o-trai']!)).toEqual({ intentId: 'gai-o-trai', targetSlot: 0 });
    expect(announceIntent(b.slots, b.fighters, GAME.intents['ruoc-re']!)).toEqual({ intentId: 'ruoc-re', targetSlot: 1 });
    const dead = { ...b.fighters, b: { ...b.fighters['b']!, hp: 0 } };
    expect(announceIntent(b.slots, dead, GAME.intents['gai-o-giua']!)).toEqual({ intentId: 'gai-o-giua', targetSlot: 1 });
  });

  it('đội [trống, Cú, Ốc] ở Lõi Gai: gai đặt theo chu kỳ 0, 1, 2 (ô trái trống vẫn nhận gai)', () => {
    let b = withFoe(start('hang-loi-gai', [null, pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]), { hp: 500, maxHp: 500 });
    expect(foe(b).intent).toEqual({ intentId: 'gai-o-trai', targetSlot: 0 });
    const placed: number[] = [];
    for (let round = 1; round <= 4; round++) {
      const r = ok(resolveFrozen(b, plan(round, { b: GUARD, c: GUARD })));
      placed.push(...r.events.flatMap((e) => (e.kind === 'o-gai-dat' ? [e.slot] : [])));
      if (round === 1) {
        expect(r.battle.spikes).toEqual({ 0: 2, 1: 0, 2: 0 });
        expect(r.events.some((e) => e.kind === 'truot')).toBe(false); // power 0: không có đòn nên không trượt
      }
      b = r.battle;
    }
    expect(placed).toEqual([0, 1, 2, 0]);
  });

  it('Ô Gai một ô có sát thương nhắm ô trống: đòn trượt ô đó, gai vẫn đặt đúng ô', () => {
    const enc: EncounterDef = {
      id: 't147-gai', speciesId: 'loi-gai', regionId: 'hrg-2-loi-gai', anchorId: 'x', enemyHp: 50, intentLoop: ['gai-dam-trai'],
      tameable: false, requiresFlags: [], elementCounter: true,
      enemies: [null, { speciesId: 'loi-gai', variant: 'nhiem-gai', hp: 50, intentLoop: ['gai-dam-trai'] }, null],
    };
    const d: GameData = {
      ...GAME,
      intents: { ...GAME.intents, 'gai-dam-trai': { id: 'gai-dam-trai', name: 'Gai Đâm Trái', power: 5, preferSlot: 0, effect: 'o-gai' } },
      encounters: { ...GAME.encounters, [enc.id]: enc },
    };
    const made = createBattle(enc, [null, pet('b', 'cu-la-ban'), null], d);
    if (!made.ok) throw new Error(made.reason);
    const r = ok(resolveFrozen(made.battle, plan(1, { b: GUARD }), d));
    expect(r.events).toContainEqual({ kind: 'truot', enemySlot: 1, intentId: 'gai-dam-trai', slot: 0 });
    expect(r.events).toContainEqual({ kind: 'o-gai-dat', enemySlot: 1, slot: 0, rounds: 2 });
    expect(r.battle.fighters['b']!.hp).toBe(36);
  });
});
