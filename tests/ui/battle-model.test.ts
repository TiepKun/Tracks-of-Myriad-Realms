import { describe, expect, it } from 'vitest';
import type { BattleState } from '../../src/core/combat/types';
import {
  buildPlan, cycleUid, describeEvent, describeEvents, effectLabels, foldEvents, intentBanner, nextUnassigned, setCommand, submitIntent, submitLabel, swapPreview,
} from '../../src/ui/battle-model';

const battle = (over: Partial<BattleState> = {}): BattleState => ({
  encounterId: 'gap-nam-o', round: 1, phase: 'lap-lenh',
  slots: ['a', 'b', null],
  fighters: {
    a: { speciesId: 'bo-den', level: 1, hp: 32, maxHp: 32, focus: 0 },
    b: { speciesId: 'nam-o', level: 1, hp: 30, maxHp: 30, focus: 1 },
  },
  enemies: [null, { speciesId: 'nam-o', variant: 'thuong', hp: 30, maxHp: 30, loopIndex: 1, playerDamagePct: 100, exposedPct: 100, intent: { intentId: 'hat-bao-tu', targetSlot: 1 } }, null],
  spikes: { 0: 0, 1: 0, 2: 0 },
  ...over,
});

describe('setCommand / buildPlan', () => {
  it('kỹ năng bị chặn khi Tập trung 0, cho phép khi ≥ 1', () => {
    const r = setCommand(battle(), {}, 'a', { kind: 'ky-nang' });
    expect(r.ok).toBe(false);
    expect(setCommand(battle(), {}, 'b', { kind: 'ky-nang' }).ok).toBe(true);
  });
  it('đổi chỗ: ô đích phải có pet sống, khác ô mình, tối đa một lần', () => {
    const b = battle();
    expect(setCommand(b, {}, 'a', { kind: 'doi-cho', withSlot: 0 }).ok).toBe(false);
    expect(setCommand(b, {}, 'a', { kind: 'doi-cho', withSlot: 2 }).ok).toBe(false);
    const ok = setCommand(b, {}, 'a', { kind: 'doi-cho', withSlot: 1 });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(setCommand(b, ok.draft, 'b', { kind: 'doi-cho', withSlot: 0 }).ok).toBe(false);
  });
  it('buildPlan cần đủ lệnh cho pet còn sống và mang đúng số vòng', () => {
    const b = battle({ round: 3 });
    expect(buildPlan(b, { a: { kind: 'phong-thu' } }).ok).toBe(false);
    const r = buildPlan(b, { a: { kind: 'phong-thu' }, b: { kind: 'danh-thuong' } });
    expect(r).toEqual({ ok: true, plan: { round: 3, commands: { a: { kind: 'phong-thu' }, b: { kind: 'danh-thuong' } } } });
  });
  it('bỏ qua pet đã gục khi dựng kế hoạch', () => {
    const b = battle();
    b.fighters.b = { ...b.fighters.b!, hp: 0 };
    const r = buildPlan(b, { a: { kind: 'danh-thuong' } });
    expect(r.ok && Object.keys(r.plan.commands)).toEqual(['a']);
  });
  it('nextUnassigned và cycleUid đi vòng theo thứ tự ô', () => {
    const b = battle();
    expect(nextUnassigned(b, {}, null)).toBe('a');
    expect(nextUnassigned(b, { a: { kind: 'phong-thu' } }, 'a')).toBe('b');
    expect(nextUnassigned(b, { a: { kind: 'phong-thu' }, b: { kind: 'phong-thu' } }, 'a')).toBeNull();
    expect(cycleUid(b, 'b', 1)).toBe('a');
    expect(cycleUid(b, 'a', -1)).toBe('b');
  });
});

describe('lời tiếng Việt', () => {
  it('biểu ngữ ý định', () => {
    const b = battle();
    expect(intentBanner(b).text).toBe('Hất Bào Tử · 6 sát thương → ô Giữa');
    expect(intentBanner(battle({ enemies: [null, { ...b.enemies[1]!, intent: { intentId: 'xoe-tan', targetSlot: null } }, null] })).text).toBe('Xòe Tán · không gây sát thương · vòng sau bạn gây ×0,5');
  });
  it('mô tả từng loại sự kiện', () => {
    const b = battle();
    expect(describeEvent(b, { kind: 'pet-danh', enemySlot: 1, uid: 'a', slot: 0, via: 'danh-thuong', damage: 7, enemyHp: 23, focus: 1 }))
      .toBe('Bọ Đèn đánh thường, gây 7 sát thương (Nấm Ô còn 23 HP).');
    expect(describeEvent(b, { kind: 'doi-cho', initiatorUid: 'a', partnerUid: 'b', fromSlot: 0, toSlot: 1 }))
      .toBe('Bọ Đèn đổi chỗ với Nấm Ô (sang ô Giữa).');
    expect(describeEvent(b, { kind: 'dich-danh', enemySlot: 1, intentId: 'hat-bao-tu', uid: 'b', slot: 1, power: 6, reductionPct: 50, damage: 3, hp: 27 }))
      .toContain('giảm 50%');
    expect(describeEvent(b, { kind: 'truot', enemySlot: 1, intentId: 'hat-bao-tu', slot: 2 })).toContain('trượt');
    expect(describeEvent(b, { kind: 'phan-don', enemySlot: 1, uid: 'a', slot: 0, damage: 4, enemyHp: 10 })).toContain('phản đòn 4');
    expect(describeEvent(b, { kind: 'pet-guc', uid: 'a', slot: 0 })).toBe('Bọ Đèn gục.');
    expect(describeEvent(b, { kind: 'y-dinh-moi', enemySlot: 1, round: 2, intentId: 'xoe-tan', targetSlot: null, loopIndex: 0 })).toBeNull();
    expect(describeEvents(b, [{ kind: 'dich-guc', enemySlot: 1 }, { kind: 'thang' }])).toEqual(['Nấm Ô gục.', 'Bạn thắng trận!']);
  });
  it('foldEvents cập nhật HP, Tập trung và vị trí', () => {
    const f = foldEvents(battle(), [
      { kind: 'doi-cho', initiatorUid: 'a', partnerUid: 'b', fromSlot: 0, toSlot: 1 },
      { kind: 'pet-danh', enemySlot: 1, uid: 'b', slot: 0, via: 'danh-thuong', damage: 7, enemyHp: 0, focus: 2 },
      { kind: 'dich-guc', enemySlot: 1 },
      { kind: 'dich-danh', enemySlot: 1, intentId: 'hat-bao-tu', uid: 'a', slot: 1, power: 6, reductionPct: 0, damage: 6, hp: 26 },
    ]);
    expect(f.slots).toEqual(['b', 'a', null]);
    expect(f.enemies[1]!.hp).toBe(0);
    expect(f.fighters.b?.focus).toBe(2);
    expect(f.fighters.a?.hp).toBe(26);
  });
});

describe('xem trước đổi chỗ và nhãn hiệu ứng (T-052)', () => {
  it('swapPreview nêu vị trí cuối và lượt mất; pet kia giữ lệnh', () => {
    const b = battle();
    expect(swapPreview(b, {})).toBeNull();
    expect(swapPreview(b, { a: { kind: 'phong-thu' } })).toBeNull();
    const p = swapPreview(b, { a: { kind: 'doi-cho', withSlot: 1 }, b: { kind: 'danh-thuong' } });
    expect(p?.after).toEqual(['Nấm Ô', 'Bọ Đèn', '']);
    expect(p?.initiatorNote).toBe('Mất lượt · đổi với Nấm Ô');
    expect(p?.text).toBe('Sau đổi: Trái Nấm Ô · Giữa Bọ Đèn · Phải trống');
    expect(p?.partnerUid).toBe('b');
  });
  it('swapPreview bỏ qua ô đích trống', () => {
    expect(swapPreview(battle(), { a: { kind: 'doi-cho', withSlot: 2 } })).toBeNull();
  });
  it('effectLabels chỉ hiện khi khác 100', () => {
    const b = battle();
    expect(effectLabels(b)).toEqual([]);
    const xt = battle({ enemies: [null, { ...b.enemies[1]!, playerDamagePct: 50 }, null] });
    expect(effectLabels(xt)).toEqual(['Sát thương của bạn ×0,5 vòng này']);
    const hv = battle({ enemies: [null, { ...b.enemies[1]!, exposedPct: 150 }, null] });
    expect(effectLabels(hv)).toEqual(['Địch lộ điểm yếu ×1,5']);
  });
});

describe('T-132 nút Chốt vòng theo trạng thái sân', () => {
  it('sân bận: tua, và chốt luôn khi đủ lệnh; sân rảnh: chốt', () => {
    expect(submitIntent(true, true)).toEqual({ fastForward: true, submit: true });
    expect(submitIntent(true, false)).toEqual({ fastForward: true, submit: false });
    expect(submitIntent(false, true)).toEqual({ fastForward: false, submit: true });
    expect(submitIntent(false, false)).toEqual({ fastForward: false, submit: true });
  });
  it('nhãn: Đang diễn… khi sân bận, Đang xử lý khi đã gửi lệnh', () => {
    expect(submitLabel(false, true)).toContain('Đang diễn…');
    expect(submitLabel(false, false)).toBe('Chốt vòng (Enter)');
    expect(submitLabel(true, true)).toBe('Đang xử lý...');
    expect(submitLabel(false, true, false)).toBe('Đang diễn… (Enter: tua)');
  });
});
