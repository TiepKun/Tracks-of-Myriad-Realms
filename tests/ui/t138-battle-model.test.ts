import { describe, expect, it } from 'vitest';
import { createBattle, GAME_DATA, resolveRound } from '../../src/core/combat';
import type { BattleEvent, BattleState } from '../../src/core/combat';
import type { Slot } from '../../src/core/data/types';
import {
  armorView, intentBanner, buildPlan, commandLabel, counterPreview, cycleTarget, defaultTarget, describeEvents, elementsShown, enemyIntentView, foeLabel, foesTitle,
  foldEvents, needsTargetPick, roundCallouts, setCommand, spikeBadge, stageView, threatSlots,
} from '../../src/ui/battle-model';

// T-138. Chọn ô địch, thẻ ý định riêng, Ô Gai, giáp, hệ khắc: toàn hàm thuần của tầng UI.
const pet = (uid: string, speciesId: string, level = 1) => ({ uid, speciesId, level, hp: GAME_DATA.species[speciesId]!.hpByLevel[level - 1]! });
const made = (id: string, party: Parameters<typeof createBattle>[1]): BattleState => {
  const r = createBattle(GAME_DATA.encounters[id]!, party, GAME_DATA);
  if (!r.ok) throw new Error(r.reason);
  return r.battle;
};
const withHp = (b: BattleState, slot: 0 | 1 | 2, hp: number): BattleState => {
  const enemies = [...b.enemies] as BattleState['enemies'];
  enemies[slot] = { ...enemies[slot]!, hp };
  return { ...b, enemies };
};
const lane = () => made('hang-hanh-lang', [pet('a', 'nam-o'), pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]);
const single = () => made('gap-nam-o', [pet('a', 'nam-o'), null, null]);

describe('T-138 chọn ô địch', () => {
  it('needsTargetPick: đánh luôn cần chọn khi từ hai địch sống; Tán Che (phòng thủ) thì không; Kim Xoáy thì có', () => {
    const b = lane();
    expect(needsTargetPick(b, 'a', 'danh-thuong')).toBe(true);
    expect(needsTargetPick(b, 'a', 'ky-nang')).toBe(false); // Nấm Ô: Tán Che
    expect(needsTargetPick(b, 'b', 'ky-nang')).toBe(true); // Cú: Kim Xoáy
    expect(needsTargetPick(b, 'a', 'phong-thu')).toBe(false);
    expect(needsTargetPick(withHp(withHp(b, 0, 0), 2, 0), 'a', 'danh-thuong')).toBe(false); // còn một địch sống
    expect(needsTargetPick(single(), 'a', 'danh-thuong')).toBe(false);
  });
  it('setCommand từ chối đánh thiếu ô địch và địch đã gục; nhận địch sống; phòng thủ không cần', () => {
    const b = withHp(lane(), 2, 0);
    expect(setCommand(b, {}, 'a', { kind: 'danh-thuong' })).toEqual({ ok: false, reason: 'Hãy chọn địch để đánh (←/→ rồi Enter).' });
    expect(setCommand(b, {}, 'a', { kind: 'danh-thuong', targetEnemySlot: 2 })).toEqual({ ok: false, reason: 'Địch đó đã gục.' });
    expect(setCommand(b, {}, 'a', { kind: 'danh-thuong', targetEnemySlot: 1 }).ok).toBe(true);
    expect(setCommand(b, {}, 'a', { kind: 'phong-thu' }).ok).toBe(true);
    expect(setCommand(single(), {}, 'a', { kind: 'danh-thuong' }).ok).toBe(true);
  });
  it('buildPlan không tự gán địch khi từ hai địch sống; trận một địch không thêm ô địch', () => {
    const b = lane();
    expect(buildPlan(b, { a: { kind: 'danh-thuong' }, b: { kind: 'phong-thu' }, c: { kind: 'phong-thu' } })).toEqual({ ok: false, reason: 'Nấm Ô chưa chọn địch để đánh.' });
    const full = buildPlan(b, { a: { kind: 'danh-thuong', targetEnemySlot: 1 }, b: { kind: 'phong-thu' }, c: { kind: 'phong-thu' } });
    expect(full.ok && resolveRound(b, full.plan, GAME_DATA).ok).toBe(true);
    const r = buildPlan(single(), { a: { kind: 'danh-thuong' } });
    expect(r.ok && r.plan.commands).toEqual({ a: { kind: 'danh-thuong' } });
  });
  it('cycleTarget bỏ địch gục và quay vòng; defaultTarget lấy mục tiêu cũ còn sống, không thì địch sống trái nhất', () => {
    const b = withHp(lane(), 1, 0);
    expect(cycleTarget(b, 0, 1)).toBe(2);
    expect(cycleTarget(b, 2, 1)).toBe(0);
    expect(cycleTarget(b, 0, -1)).toBe(2);
    expect(cycleTarget(lane(), 1, 1)).toBe(2);
    expect(defaultTarget(lane(), { a: { kind: 'danh-thuong', targetEnemySlot: 2 } }, 'a')).toBe(2);
    expect(defaultTarget(b, { a: { kind: 'danh-thuong', targetEnemySlot: 1 } }, 'a')).toBe(0);
    expect(defaultTarget(lane(), {}, 'a')).toBe(0);
  });
  it('nhãn lệnh có tên địch và ô; tên địch cùng loài thêm ô', () => {
    const b = lane();
    expect(foeLabel(b, 0)).toBe('Bọ Đèn Nhiễm Gai (Trái)');
    expect(foeLabel(b, 1)).toBe('Nấm Ô Nhiễm Gai');
    expect(commandLabel({ kind: 'danh-thuong', targetEnemySlot: 1 }, b)).toBe('Đánh thường → Nấm Ô Nhiễm Gai (ô Giữa)');
    expect(commandLabel({ kind: 'danh-thuong', targetEnemySlot: 0 }, b)).toBe('Đánh thường → Bọ Đèn Nhiễm Gai (Trái)'); // không lặp ô
    expect(foesTitle(b)).toBe('Bọ Đèn Nhiễm Gai và Nấm Ô Nhiễm Gai');
    expect(foesTitle(single())).toBe('Nấm Ô');
  });
});

describe('T-138 ý định, Ô Gai, giáp, hệ', () => {
  it('enemyIntentView: diện rộng ghi phần trăm và các ô; Choáng; ô trống hoặc địch gục là null', () => {
    const b = lane();
    const v = enemyIntentView(b, 1)!;
    expect(v.isArea).toBe(true);
    expect(v.spikes).toBe(true);
    expect(v.text).toContain('60%');
    expect(v.text).toContain('Ô Gai');
    expect(v.targetSlots.length).toBeGreaterThanOrEqual(2);
    expect(enemyIntentView(withHp(b, 1, 0), 1)).toBeNull();
    expect(enemyIntentView(single(), 0)).toBeNull();
    const stunned = { ...b, enemies: [b.enemies[0], { ...b.enemies[1]!, intent: { intentId: 'choang', targetSlot: null } }, b.enemies[2]] } as unknown as BattleState;
    expect(enemyIntentView(stunned, 1)?.text).toBe('Choáng · không làm gì');
  });
  it('threatSlots là hợp mọi ô bị nhắm; vòng 1 Hành Lang Gai nhắm cả ba ô', () => {
    expect(threatSlots(lane())).toEqual([0, 1, 2]);
  });
  it('spikeBadge chỉ có khi ô còn gai', () => {
    const b = { ...lane(), spikes: { 0: 0, 1: 2, 2: 0 } } as BattleState;
    expect(spikeBadge(b, 1)).toBe('Ô Gai · còn 2 vòng');
    expect(spikeBadge(b, 0)).toBeNull();
  });
  it('elementsShown và counterPreview theo luật hệ', () => {
    expect(elementsShown(lane())).toBe(true);
    expect(elementsShown(single())).toBe(false);
    const boss = made('hang-me-re', [pet('a', 'nam-o'), pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]);
    expect(counterPreview(boss, 'a', 1)).toBe(true); // Nấm Ô khắc Mẹ Rễ Ngược (hệ Đá)
    expect(counterPreview(single(), 'a', 1)).toBe(false);
  });
  it('armorView: boss 2/2, Lõi Gai (giáp 0) và địch thường là null', () => {
    const boss = made('hang-me-re', [pet('a', 'nam-o'), null, null]);
    expect(armorView(boss, 1)).toEqual({ armor: 2, max: 2 });
    expect(armorView(made('hang-loi-gai', [pet('a', 'nam-o'), null, null]), 1)).toBeNull();
    expect(armorView(lane(), 1)).toBeNull();
  });
  it('thanh giáp đọc trạng thái: sự kiện kết thúc ở vo-giap (giáp 0) nhưng state cuối vòng đã đặt giáp về 2 (T-154)', () => {
    const boss = made('hang-me-re', [pet('a', 'nam-o'), null, null]);
    const events: BattleEvent[] = [
      { kind: 'mat-giap', enemySlot: 1, armor: 1 },
      { kind: 'vo-giap', enemySlot: 1 },
    ];
    const folded = foldEvents(boss, events);
    expect(armorView(folded, 1)).toEqual({ armor: 0, max: 2 });
    // state sau resolve: giáp đặt lại 2 mà không có sự kiện nào báo; BattleScreen gán battle = state nên phải đọc ra 2/2.
    const enemies = [...boss.enemies] as BattleState['enemies'];
    enemies[1] = { ...enemies[1]!, armor: 2 };
    expect(armorView({ ...boss, enemies }, 1)).toEqual({ armor: 2, max: 2 });
  });
  it('roundCallouts: Khắc hệ!, Vỡ giáp!, Giai đoạn 2!', () => {
    const ev: BattleEvent[] = [
      { kind: 'pet-danh', uid: 'a', slot: 0, enemySlot: 1, via: 'danh-thuong', damage: 9, enemyHp: 20, focus: 1, elementCounter: true },
      { kind: 'vo-giap', enemySlot: 1 },
      { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 },
    ];
    expect(roundCallouts(ev)).toEqual([
      { enemySlot: 1, text: 'Khắc hệ!' }, { enemySlot: 1, text: 'Vỡ giáp!' }, { enemySlot: 1, text: 'Giai đoạn 2!' },
    ]);
  });
  it('nhật ký: vỡ giáp cùng vòng đổi giai đoạn không nhắc choáng và có dòng đổi giai đoạn', () => {
    const boss = made('hang-me-re', [pet('a', 'nam-o'), null, null]);
    const lines = describeEvents(boss, [{ kind: 'vo-giap', enemySlot: 1 }, { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 }]);
    expect(lines.join('\n')).toContain('giai đoạn 2');
    expect(lines.join('\n')).not.toMatch(/choáng/i);
  });
  it('foldEvents áp giáp, giai đoạn và Ô Gai; stageView có ba ô địch, hợp ô bị nhắm và ô đang chọn', () => {
    const boss = made('hang-me-re', [pet('a', 'nam-o'), null, null]);
    const f = foldEvents(boss, [{ kind: 'mat-giap', enemySlot: 1, armor: 1 }]);
    expect(f.enemies[1]!.armor).toBe(1);
    const g = foldEvents(f, [{ kind: 'vo-giap', enemySlot: 1 }, { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 }]);
    expect(g.enemies[1]!.armor).toBe(2);
    const s = foldEvents(lane(), [{ kind: 'o-gai-dat', enemySlot: 1, slot: 0, rounds: 2 }, { kind: 'o-gai-dat', enemySlot: 1, slot: 2, rounds: 2 }]);
    expect(s.spikes).toMatchObject({ 0: 2, 2: 2 });
    expect(foldEvents(s, [{ kind: 'o-gai-het', slot: 0 }]).spikes[0]).toBe(0);
    const v = stageView(lane(), 'a', false, 2);
    expect(v.enemies.map((e) => e?.variant)).toEqual(['nhiem-gai', 'nhiem-gai', 'nhiem-gai']);
    expect(v.targetSlots).toEqual([0, 1, 2]);
    expect(v.pickSlot).toBe(2);
    expect(stageView(boss, 'a', false).enemies[1]).toMatchObject({ variant: 'boss', armor: 2 });
    const ended = stageView(lane(), 'a', true, 2);
    expect(ended.targetSlots).toEqual([]);
    expect(ended.pickSlot).toBeNull();
  });
});

describe('T-138 review vòng 1: trận một địch (boss) dùng đúng ý định diện rộng', () => {
  const boss = (intentId: string, targetSlots?: Slot[]): BattleState => {
    const b = made('hang-me-re', [pet('a', 'nam-o'), pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]);
    const enemies = [...b.enemies] as BattleState['enemies'];
    enemies[1] = { ...enemies[1]!, intent: { intentId, targetSlot: targetSlots?.[0] ?? null, ...(targetSlots ? { targetSlots } : {}) } as never };
    return { ...b, enemies };
  };
  it('Gai Tràn: banner ghi hai ô và đặt Ô Gai; thẻ Bị nhắm theo threatSlots', () => {
    const b = boss('gai-tran', [1, 2]);
    const t = intentBanner(b).text;
    expect(t).toContain('Giữa + Phải');
    expect(t).toContain('đặt Ô Gai');
    expect(threatSlots(b)).toEqual([1, 2]);
  });
  it('Quét Rễ: banner ghi sát thương diện rộng 40% mỗi ô, cả hàng', () => {
    const t = intentBanner(boss('quet-re')).text;
    expect(t).toContain('4 sát thương mỗi ô (40%)');
    expect(t).toContain('cả hàng');
  });
  it('foeLabel: Lõi Gai và Mẹ Rễ Ngược chỉ có dạng hang nên không thêm "Nhiễm Gai"', () => {
    const b = made('hang-loi-gai', [pet('a', 'nam-o'), null, null]);
    expect(foeLabel(b, 1)).not.toContain('Nhiễm Gai');
  });
});
