import { describe, expect, it } from 'vitest';
import { resolveRound } from '../../src/core/combat';
import { CU_LA_BAN_THU, TEST_DATA } from '../fixtures/encounters';
import { ATK, atRound, data, foe, GUARD, ok, pet, plan, resolveFrozen, SKILL, start, swapWith, withFocus, withFoe } from './util';

describe('ca bắt buộc 1: Gió Quặt và đổi chỗ', () => {
  // Cú 72 HP, vòng 3 báo Gió Quặt (12) vào ô giữa. Nấm Ô Lv.1 (30 HP) ở trái, Bọ Đèn yếu máu (5 HP) ở giữa.
  const setup = () =>
    atRound(start('gap-cu-la-ban', [pet('nam', 'nam-o'), pet('den', 'bo-den', 1, 5), null]), 3);

  it('báo trước: ý định khóa vào ô giữa', () => {
    const b = setup();
    expect(foe(b).intent).toEqual({ intentId: 'gio-quat', targetSlot: 1 });
  });

  it('Nấm Ô đổi với Bọ Đèn: Nấm Ô mất lượt, nhận 12 ở ô giữa; Bọ Đèn làm lệnh ở ô trái', () => {
    const r = ok(resolveFrozen(setup(), plan(3, { nam: swapWith(1), den: ATK })));
    expect(r.battle.slots).toEqual(['den', 'nam', null]);
    expect(r.events).toEqual([
      { kind: 'doi-cho', initiatorUid: 'nam', partnerUid: 'den', fromSlot: 0, toSlot: 1 },
      { kind: 'pet-danh', uid: 'den', slot: 0, enemySlot: 1, via: 'danh-thuong', damage: 7, enemyHp: 65, focus: 1 },
      { kind: 'dich-danh', enemySlot: 1, intentId: 'gio-quat', uid: 'nam', slot: 1, power: 12, reductionPct: 0, damage: 12, hp: 18 },
      { kind: 'y-dinh-moi', enemySlot: 1, round: 4, intentId: 'lang-gio', targetSlot: null, loopIndex: 0 },
    ]);
    expect(r.battle.fighters['nam']).toMatchObject({ hp: 18, focus: 0 }); // mất lượt: không hồi Tập trung
    expect(r.battle.fighters['den']).toMatchObject({ hp: 5, focus: 1 });
    expect(foe(r.battle).hp).toBe(65);
    expect(r.battle.round).toBe(4);
  });

  it('đối chứng: không đổi chỗ thì Bọ Đèn yếu máu bị hạ', () => {
    const r = ok(resolveFrozen(setup(), plan(3, { nam: ATK, den: ATK })));
    expect(r.battle.fighters['den']!.hp).toBe(0);
    expect(r.events).toContainEqual({ kind: 'pet-guc', uid: 'den', slot: 1 });
  });
});

describe('ca bắt buộc 2: Phòng thủ trước Húc Vỏ (Ốc, Nấm Ô Lv.1)', () => {
  it('12 → 6, rồi đòn kế của người chơi 6 → 9 và hết hạn sau vòng đó', () => {
    let b = start('gap-oc', [pet('nam', 'nam-o'), null, null]);
    // Vòng 1 (Gom Sức) và 2 (Quệt Vỏ): đánh thường hai lần. Ốc 38 → 26. Nấm Ô nhận 6 ở vòng 2.
    b = ok(resolveFrozen(b, plan(1, { nam: ATK }))).battle;
    b = ok(resolveFrozen(b, plan(2, { nam: ATK }))).battle;
    expect(foe(b).hp).toBe(26);
    expect(b.fighters['nam']!.hp).toBe(24);
    expect(foe(b).intent).toEqual({ intentId: 'huc-vo', targetSlot: 0 }); // ô giữa trống → ô còn HP đầu tiên từ trái
    // Vòng 3: Phòng thủ.
    const r3 = ok(resolveFrozen(b, plan(3, { nam: GUARD })));
    expect(r3.events).toContainEqual({
      kind: 'dich-danh', enemySlot: 1, intentId: 'huc-vo', uid: 'nam', slot: 0, power: 12, reductionPct: 50, damage: 6, hp: 18,
    });
    expect(r3.events).toContainEqual({ kind: 'hieu-ung', enemySlot: 1, intentId: 'huc-vo', effect: 'lo-diem-yeu', pct: 150 });
    expect(foe(r3.battle).exposedPct).toBe(150);
    // Vòng 4: đánh thường gây 9.
    const r4 = ok(resolveFrozen(r3.battle, plan(4, { nam: ATK })));
    expect(r4.events[0]).toEqual({ kind: 'pet-danh', uid: 'nam', slot: 0, enemySlot: 1, via: 'danh-thuong', damage: 9, enemyHp: 17, focus: 2 });
    expect(foe(r4.battle).exposedPct).toBe(100); // hết hạn
    // Vòng 5: lại 6.
    const r5 = ok(resolveFrozen(r4.battle, plan(5, { nam: ATK })));
    expect(r5.events[0]).toMatchObject({ kind: 'pet-danh', damage: 6 });
  });

  it('không Phòng thủ thì Húc Vỏ không bị chặn: nhận 12, không lộ điểm yếu', () => {
    const b = atRound(start('gap-oc', [pet('nam', 'nam-o'), null, null]), 3);
    const r = ok(resolveFrozen(b, plan(3, { nam: ATK })));
    expect(r.events).toContainEqual(expect.objectContaining({ kind: 'dich-danh', damage: 12, reductionPct: 0 }));
    expect(foe(r.battle).exposedPct).toBe(100);
  });
});

describe('ca bắt buộc 3: bài cân bằng Nấm Ô Lv.2 một mình thắng Cú 36 HP', () => {
  // Chuỗi lệnh theo GDD: đánh thường vòng 1, 2, 4, 5, 7, 8; Tán Che (kỹ năng) vòng 3, 6.
  // Tính từng vòng (Nấm Ô 36 HP, đánh thường 6, Tán Che Lv.2 giảm 75%):
  //  V1 Lắng Gió: đánh 6 (Cú 30), Tập trung 1, không nhận gì.
  //  V2 Vỗ Cánh 6: đánh 6 (Cú 24), Tập trung 2, nhận 6 → 30 HP.
  //  V3 Gió Quặt 12: Tán Che (Tập trung 1), nhận floor(12×25/100)=3 → 27 HP.
  //  V4 Lắng Gió: đánh 6 (Cú 18), Tập trung 2.
  //  V5 Vỗ Cánh 6: đánh 6 (Cú 12), Tập trung 2, nhận 6 → 21 HP.
  //  V6 Gió Quặt 12: Tán Che (Tập trung 1), nhận 3 → 18 HP.
  //  V7 Lắng Gió: đánh 6 (Cú 6), Tập trung 2.
  //  V8 Vỗ Cánh: đánh 6 (Cú 0) → Cú gục trước khi hành động, Nấm Ô còn 18 HP.
  it('Cú gục ở vòng 8 trước khi hành động, Nấm Ô còn 18 HP', () => {
    expect(CU_LA_BAN_THU.enemyHp).toBe(36);
    let b = start('cu-la-ban-thu', [pet('nam', 'nam-o', 2), null, null], TEST_DATA);
    expect(b.fighters['nam']!.hp).toBe(36);
    expect(foe(b).hp).toBe(36);
    const seq = [ATK, ATK, SKILL, ATK, ATK, SKILL, ATK, ATK];
    const hpAfter: number[] = [];
    let last: ReturnType<typeof ok> | undefined;
    seq.forEach((cmd, i) => {
      last = ok(resolveFrozen(b, plan(i + 1, { nam: cmd }), TEST_DATA));
      b = last.battle;
      hpAfter.push(b.fighters['nam']!.hp);
    });
    expect(hpAfter).toEqual([36, 30, 27, 27, 21, 18, 18, 18]);
    expect(b.phase).toBe('thang');
    expect(b.round).toBe(8);
    expect(foe(b).hp).toBe(0);
    expect(b.fighters['nam']!.hp).toBe(18);
    expect(last!.events.map((e) => e.kind)).toEqual(['pet-danh', 'dich-guc', 'thang']); // Cú không ra đòn
  });
});

describe('ca bắt buộc 4: gửi cùng RoundPlan hai lần chỉ xử lý một lần', () => {
  it('vòng thường: lần hai bị từ chối vì vòng đã đổi', () => {
    const b = start('gap-nam-o', [pet('nam', 'nam-o'), null, null]);
    const p = plan(1, { nam: ATK });
    const first = ok(resolveFrozen(b, p));
    const second = resolveFrozen(first.battle, p);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toMatch(/vòng/i);
    expect(foe(first.battle).hp).toBe(24); // chỉ trừ một lần
  });

  it('vòng thắng: lần hai bị từ chối vì trận đã kết thúc, HP không trừ thêm', () => {
    const b = withFoe(start('gap-nam-o', [pet('nam', 'nam-o'), null, null]), { hp: 6 });
    const p = plan(1, { nam: ATK });
    const first = ok(resolveFrozen(b, p));
    expect(first.battle.phase).toBe('thang');
    const second = resolveFrozen(first.battle, p);
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.reason).toMatch(/kết thúc/);
    // kể cả khi người gọi sửa round cho khớp
    expect(resolveFrozen(first.battle, plan(first.battle.round, p.commands)).ok).toBe(false);
  });

  it('vòng thua: lần hai cũng bị từ chối', () => {
    const b = start('gap-oc', [pet('nam', 'nam-o', 1, 6), null, null]);
    const dying = atRound(b, 2); // Quệt Vỏ 6 vào Nấm Ô 6 HP
    const first = ok(resolveFrozen(dying, plan(2, { nam: ATK })));
    expect(first.battle.phase).toBe('thua');
    expect(resolveFrozen(first.battle, plan(2, { nam: ATK })).ok).toBe(false);
  });
});

describe('ca bắt buộc 5: phản đòn Vỏ Xoắn hạ địch ở bước 4 là thắng, không thua', () => {
  it('địch còn 3 HP, Ốc Lv.1 (phản 4) nhận đòn qua Vỏ Xoắn: địch gục ở bước 4, vòng kết thúc thắng', () => {
    // Ốc ở ô giữa (hp 38), Nấm Ô ở ô trái chỉ còn 1 HP. Cú Vỗ Cánh (6) khóa ô giữa (trúng Ốc, không đụng Nấm Ô).
    const b0 = atRound(start('gap-cu-la-ban', [pet('nam', 'nam-o', 1, 1), pet('oc', 'oc-bac-thang', 1, 38), null]), 2);
    const b = withFocus(withFoe(b0, { hp: 3 }), 'oc', 1);
    const r = ok(resolveFrozen(b, plan(2, { nam: GUARD, oc: SKILL })));
    expect(r.events).toEqual([
      { kind: 'pet-phong-thu', uid: 'nam', slot: 0, via: 'phong-thu', reductionPct: 50, reflect: 0, focus: 0 },
      { kind: 'pet-phong-thu', uid: 'oc', slot: 1, via: 'ky-nang', reductionPct: 50, reflect: 4, focus: 0 },
      { kind: 'dich-danh', enemySlot: 1, intentId: 'vo-canh', uid: 'oc', slot: 1, power: 6, reductionPct: 50, damage: 3, hp: 35 },
      { kind: 'phan-don', enemySlot: 1, uid: 'oc', slot: 1, damage: 4, enemyHp: 0 },
      { kind: 'dich-guc', enemySlot: 1 },
      { kind: 'thang' },
    ]);
    expect(r.battle.phase).toBe('thang');
  });

  it('cả đội chỉ còn một pet sắp gục vẫn thắng nếu phản đòn hạ địch', () => {
    // Ốc 5 HP nhận 3 (giảm 50% của 6) còn 2 → còn sống nên phản được; xác nhận thắng chứ không thua.
    const b0 = atRound(start('gap-cu-la-ban', [pet('oc', 'oc-bac-thang', 1, 5), null, null]), 2);
    const b = withFocus(withFoe(b0, { hp: 4 }), 'oc', 1);
    const r = ok(resolveFrozen(b, plan(2, { oc: SKILL })));
    expect(r.battle.phase).toBe('thang');
    expect(r.battle.fighters['oc']!.hp).toBe(2);
  });

  it('pet gục vì đòn thì không phản đòn', () => {
    const b0 = atRound(start('gap-cu-la-ban', [pet('oc', 'oc-bac-thang', 1, 3), null, null]), 3);
    const b = withFocus(b0, 'oc', 1);
    const r = ok(resolveFrozen(b, plan(3, { oc: SKILL }))); // Gió Quặt 12 × 50% = 6 > 3 HP
    expect(r.events.some((e) => e.kind === 'phan-don')).toBe(false);
    expect(r.battle.phase).toBe('thua');
    expect(foe(r.battle).hp).toBe(72);
  });
});

describe('ca bắt buộc 6: pet gục bỏ lệnh', () => {
  it('pet đã gục không nhận lệnh: lệnh thừa bị từ chối, thiếu lệnh pet gục vẫn hợp lệ', () => {
    const b = start('gap-cu-la-ban', [pet('nam', 'nam-o'), pet('den', 'bo-den', 1, 0), null]);
    const bad = resolveFrozen(b, plan(1, { nam: ATK, den: ATK }));
    expect(bad.ok).toBe(false);
    const good = ok(resolveFrozen(b, plan(1, { nam: ATK })));
    expect(good.events.filter((e) => e.kind === 'pet-danh')).toHaveLength(1);
    expect(good.battle.fighters['den']).toEqual(b.fighters['den']); // không hồi Tập trung, không đổi gì
  });

  it('địch gục giữa bước 3: lệnh chưa chạy của pet sau bị hủy, địch không ra đòn', () => {
    const b0 = start('gap-nam-o', [pet('a', 'nam-o'), pet('b', 'bo-den'), pet('c', 'nam-o')]);
    const b = withFoe(b0, { hp: 7 }); // a đánh 6 (còn 1), b đánh 7 hạ gục, c bị hủy
    const r = ok(resolveFrozen(b, plan(1, { a: ATK, b: ATK, c: ATK })));
    expect(r.battle.phase).toBe('thang');
    expect(r.events.map((e) => e.kind)).toEqual(['pet-danh', 'pet-danh', 'dich-guc', 'thang']);
    expect(r.battle.fighters['c']).toEqual(b.fighters['c']);
    expect(r.battle.fighters['a']!.hp).toBe(b.fighters['a']!.hp); // địch không ra đòn
  });

  it('pet gục ở bước 4 thì vòng sau chỉ cần lệnh của pet còn sống, ý định nhắm ô còn HP đầu tiên', () => {
    const b0 = atRound(start('gap-cu-la-ban', [pet('nam', 'nam-o'), pet('den', 'bo-den', 1, 5), null]), 2);
    // Vỗ Cánh 6 vào ô giữa hạ Bọ Đèn (5 HP).
    const r = ok(resolveFrozen(b0, plan(2, { nam: ATK, den: ATK })));
    expect(r.battle.fighters['den']!.hp).toBe(0);
    expect(r.battle.phase).toBe('lap-lenh');
    expect(foe(r.battle).intent).toEqual({ intentId: 'gio-quat', targetSlot: 0 }); // ô giữa gục → ô trái
    expect(resolveFrozen(r.battle, plan(3, { nam: ATK, den: ATK })).ok).toBe(false);
    expect(resolveRound(r.battle, plan(3, { nam: ATK }), data).ok).toBe(true);
  });
});
