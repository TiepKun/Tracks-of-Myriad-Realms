import { describe, expect, it } from 'vitest';
import { announceIntent, createBattle, resolveRound } from '../../src/core/combat';
import type { PetCommand } from '../../src/core/combat';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { ATK, atRound, data, foe, GUARD, ok, pet, plan, resolveFrozen, SKILL, start, swapWith, withFocus, withFoe } from './util';

const three = () => start('gap-cu-la-ban', [pet('a', 'nam-o'), pet('b', 'bo-den'), pet('c', 'oc-bac-thang')]);

function rejected(b: ReturnType<typeof three>, p: ReturnType<typeof plan>): string {
  const r = resolveFrozen(b, p);
  expect(r.ok).toBe(false);
  if (r.ok) throw new Error('đáng lẽ bị từ chối');
  expect(r.reason).toMatch(/[ạảãàáâấầẩẫậăắằẳẵặđêếềểễệôốồổỗộơớờởỡợưứừửữựíìỉĩịýỳỷỹỵúùủũụéèẻẽẹóòỏõọ]/i);
  return r.reason;
}

describe('từ chối kế hoạch không hợp lệ (đầu vào không đổi)', () => {
  it('thiếu lệnh', () => {
    expect(rejected(three(), plan(1, { a: ATK, b: ATK }))).toMatch(/chưa có lệnh/);
  });
  it('thừa lệnh (pet lạ)', () => {
    expect(rejected(three(), plan(1, { a: ATK, b: ATK, c: ATK, z: ATK }))).toMatch(/thừa/);
  });
  it('hai đổi chỗ', () => {
    expect(rejected(three(), plan(1, { a: swapWith(1), b: swapWith(2), c: ATK }))).toMatch(/một lần/);
  });
  it('đổi với ô trống', () => {
    const b = start('gap-cu-la-ban', [pet('a', 'nam-o'), null, pet('c', 'oc-bac-thang')]);
    expect(rejected(b, plan(1, { a: swapWith(1), c: ATK }))).toMatch(/trống/);
  });
  it('đổi với pet gục', () => {
    const b = start('gap-cu-la-ban', [pet('a', 'nam-o'), pet('b', 'bo-den', 1, 0), null]);
    expect(rejected(b, plan(1, { a: swapWith(1) }))).toMatch(/gục/);
  });
  it('đổi với chính mình', () => {
    expect(rejected(three(), plan(1, { a: swapWith(0), b: ATK, c: ATK }))).toMatch(/chính mình/);
  });
  it('ô đổi ngoài khoảng', () => {
    expect(rejected(three(), plan(1, { a: { kind: 'doi-cho', withSlot: 3 as never }, b: ATK, c: ATK }))).toMatch(/không hợp lệ/);
  });
  it('lệnh lạ', () => {
    expect(rejected(three(), plan(1, { a: { kind: 'bay' } as unknown as PetCommand, b: ATK, c: ATK }))).toMatch(/không hợp lệ/);
  });
  it('kỹ năng khi Tập trung 0', () => {
    expect(rejected(three(), plan(1, { a: SKILL, b: ATK, c: ATK }))).toMatch(/Tập trung/);
  });
  it('round sai (cũ và tương lai)', () => {
    const b = three();
    expect(rejected(b, plan(0, { a: ATK, b: ATK, c: ATK }))).toMatch(/vòng/);
    expect(rejected(b, plan(2, { a: ATK, b: ATK, c: ATK }))).toMatch(/vòng/);
  });
  it('phase không phải lap-lenh', () => {
    for (const phase of ['thang', 'thua'] as const) {
      expect(rejected({ ...three(), phase }, plan(1, { a: ATK, b: ATK, c: ATK }))).toMatch(/kết thúc/);
    }
  });
  it('dữ liệu thiếu: encounter/ý định lạ bị từ chối, không ném lỗi', () => {
    const b = three();
    expect(resolveRound({ ...b, encounterId: 'constructor' }, plan(1, { a: ATK, b: ATK, c: ATK }), data).ok).toBe(false);
    expect(resolveRound(withFoe(b, { intent: { intentId: '__proto__', targetSlot: 1 } }), plan(1, { a: ATK, b: ATK, c: ATK }), data).ok).toBe(false);
  });
  it('uid trùng khóa prototype không gây lỗi', () => {
    const b = three();
    const r = resolveRound(b, plan(1, { a: ATK, b: ATK, c: ATK, constructor: ATK } as never), data);
    expect(r.ok).toBe(false);
  });
});

describe('tập trung', () => {
  it('đánh thường +1 kẹp ở 2, kỹ năng −1', () => {
    let b = start('gap-nam-o', [pet('a', 'nam-o'), null, null]);
    b = ok(resolveFrozen(b, plan(1, { a: ATK }))).battle;
    b = ok(resolveFrozen(b, plan(2, { a: ATK }))).battle;
    b = ok(resolveFrozen(b, plan(3, { a: ATK }))).battle;
    expect(b.fighters['a']!.focus).toBe(2);
    b = ok(resolveFrozen(b, plan(4, { a: SKILL }))).battle;
    expect(b.fighters['a']!.focus).toBe(1);
  });
  it('Tập trung riêng từng pet; Phòng thủ không đổi Tập trung', () => {
    const b = start('gap-cu-la-ban', [pet('a', 'nam-o'), pet('b', 'bo-den'), null]);
    const r = ok(resolveFrozen(b, plan(1, { a: ATK, b: GUARD })));
    expect(r.battle.fighters['a']!.focus).toBe(1);
    expect(r.battle.fighters['b']!.focus).toBe(0);
  });
  it('Kỹ năng sát thương Bọ Đèn: Tia Đèn 10, kể cả khi đang lộ điểm yếu', () => {
    let b = start('gap-cu-la-ban', [pet('d', 'bo-den'), null, null]);
    b = ok(resolveFrozen(b, plan(1, { d: ATK }))).battle;
    const r = ok(resolveFrozen({ ...withFoe(b, { exposedPct: 150 }), round: 2 }, plan(2, { d: SKILL })));
    expect(r.events[0]).toMatchObject({ kind: 'pet-danh', via: 'ky-nang', damage: 15, focus: 0 });
  });
});

describe('Xòe Tán và giảm sát thương theo ô', () => {
  it('Xòe Tán giảm 50% đòn người chơi chỉ ở vòng kế, rồi hết hạn', () => {
    let b = start('gap-nam-o', [pet('a', 'bo-den'), null, null]); // Bọ Đèn đánh 7
    const r1 = ok(resolveFrozen(b, plan(1, { a: ATK })));
    expect(r1.events).toContainEqual({ kind: 'hieu-ung', enemySlot: 1, intentId: 'xoe-tan', effect: 'giam-sat-thuong-nguoi-choi', pct: 50 });
    expect(r1.events).toContainEqual({ kind: 'dich-chuan-bi', enemySlot: 1, intentId: 'xoe-tan' });
    expect(foe(r1.battle).playerDamagePct).toBe(50);
    expect(foe(r1.battle).intent).toEqual({ intentId: 'hat-bao-tu', targetSlot: 0 });
    b = r1.battle;
    const r2 = ok(resolveFrozen(b, plan(2, { a: ATK })));
    expect(r2.events[0]).toMatchObject({ kind: 'pet-danh', damage: 3 }); // floor(7×50/100)
    expect(foe(r2.battle).playerDamagePct).toBe(100);
    const r3 = ok(resolveFrozen(r2.battle, plan(3, { a: ATK })));
    expect(r3.events[0]).toMatchObject({ kind: 'pet-danh', damage: 7 });
  });
  it('Xòe Tán ở vòng đó: Phòng thủ không có tác dụng gì (power 0, không nhận đòn)', () => {
    const b = start('gap-nam-o', [pet('a', 'nam-o'), null, null]);
    const r = ok(resolveFrozen(b, plan(1, { a: GUARD })));
    expect(r.battle.fighters['a']!.hp).toBe(30);
    expect(r.events.some((e) => e.kind === 'dich-danh')).toBe(false);
  });
  it('giảm chỉ tính cho pet ở ô bị đánh, không lan sang pet khác', () => {
    const b = atRound(start('gap-cu-la-ban', [pet('a', 'nam-o'), pet('b', 'bo-den'), null]), 2);
    // Vỗ Cánh 6 vào ô giữa (b). a Phòng thủ không giúp b.
    const r = ok(resolveFrozen(b, plan(2, { a: GUARD, b: ATK })));
    expect(r.events).toContainEqual(expect.objectContaining({ kind: 'dich-danh', uid: 'b', reductionPct: 0, damage: 6 }));
    // b Phòng thủ thì giảm.
    const r2 = ok(resolveFrozen(b, plan(2, { a: ATK, b: GUARD })));
    expect(r2.events).toContainEqual(expect.objectContaining({ kind: 'dich-danh', uid: 'b', reductionPct: 50, damage: 3 }));
  });
  it('sàn tối thiểu 1: Tán Che Lv.2 trước đòn 6 còn 1', () => {
    const b0 = atRound(start('gap-cu-la-ban', [pet('a', 'nam-o', 2), null, null]), 2);
    const b = withFocus(b0, 'a', 1);
    const r = ok(resolveFrozen(b, plan(2, { a: SKILL })));
    expect(r.events).toContainEqual(expect.objectContaining({ kind: 'dich-danh', reductionPct: 75, damage: 1 }));
  });
  it('Tán Che Lv.1 giảm 50% (theo cấp)', () => {
    const b0 = atRound(start('gap-cu-la-ban', [pet('a', 'nam-o', 1), null, null]), 3);
    const b = withFocus(b0, 'a', 1);
    const r = ok(resolveFrozen(b, plan(3, { a: SKILL })));
    expect(r.events).toContainEqual(expect.objectContaining({ kind: 'dich-danh', reductionPct: 50, damage: 6 }));
  });
  it('Húc Vỏ bị chặn bằng kỹ năng đỡ cũng lộ điểm yếu; đòn 0 sức mạnh không tính là chặn', () => {
    const b0 = atRound(start('gap-oc', [pet('a', 'nam-o'), null, null]), 3);
    const b = withFocus(b0, 'a', 1);
    expect(foe(ok(resolveFrozen(b, plan(3, { a: SKILL }))).battle).exposedPct).toBe(150);
    // Vòng 1 Gom Sức (power 0) với Phòng thủ: không hiệu ứng.
    const g = ok(resolveFrozen(start('gap-oc', [pet('a', 'nam-o'), null, null]), plan(1, { a: GUARD })));
    expect(foe(g.battle).exposedPct).toBe(100);
  });
  it('Phòng thủ trước Húc Vỏ nhưng pet gục thì vẫn tính là chặn (đòn trúng), không phản đòn', () => {
    const b = atRound(start('gap-oc', [pet('a', 'nam-o', 1, 3), null, null]), 3);
    const r = ok(resolveFrozen(b, plan(3, { a: GUARD })));
    expect(r.battle.phase).toBe('thua');
    expect(r.events).toContainEqual({ kind: 'hieu-ung', enemySlot: 1, intentId: 'huc-vo', effect: 'lo-diem-yeu', pct: 150 });
    expect(r.events.some((e) => e.kind === 'phan-don')).toBe(false);
  });
});

describe('ý định', () => {
  const d = data.intents;
  const fighters = three().fighters;
  it('preferSlot null → targetSlot null', () => {
    expect(announceIntent(['a', 'b', 'c'], fighters, d['lang-gio']!)).toEqual({ intentId: 'lang-gio', targetSlot: null });
  });
  it('ô ưu tiên còn HP thì nhắm', () => {
    expect(announceIntent(['a', 'b', 'c'], fighters, d['gio-quat']!).targetSlot).toBe(1);
  });
  it('ô ưu tiên trống hoặc gục → ô còn HP đầu tiên từ trái', () => {
    expect(announceIntent(['a', null, 'c'], fighters, d['gio-quat']!).targetSlot).toBe(0);
    expect(announceIntent([null, null, 'c'], fighters, d['gio-quat']!).targetSlot).toBe(2);
    const dead = { ...fighters, b: { ...fighters['b']!, hp: 0 }, a: { ...fighters['a']!, hp: 0 } };
    expect(announceIntent(['a', 'b', 'c'], dead, d['gio-quat']!).targetSlot).toBe(2);
  });
  it('không còn pet sống → null', () => {
    expect(announceIntent([null, null, null], {}, d['gio-quat']!).targetSlot).toBeNull();
  });
  it('ô đã khóa trượt khi ô đó trống (trạng thái ngoài luật): sự kiện truot, không đánh ai', () => {
    const b = withFoe(start('gap-cu-la-ban', [pet('a', 'nam-o'), null, null]), { intent: { intentId: 'vo-canh', targetSlot: 2 }, loopIndex: 1 });
    const r = ok(resolveFrozen({ ...b, round: 2 }, plan(2, { a: ATK })));
    expect(r.events).toContainEqual({ kind: 'truot', enemySlot: 1, intentId: 'vo-canh', slot: 2 });
    expect(r.battle.fighters['a']!.hp).toBe(30);
  });
  it('vòng chu kỳ quay lại đầu và công bố lại theo đội hình sau hoán đổi', () => {
    let b = start('gap-cu-la-ban', [pet('a', 'nam-o'), pet('b', 'bo-den'), null]);
    b = ok(resolveFrozen(b, plan(1, { a: ATK, b: ATK }))).battle;
    b = ok(resolveFrozen(b, plan(2, { a: ATK, b: GUARD }))).battle;
    expect(b.round).toBe(3);
    const r = ok(resolveFrozen(b, plan(3, { a: ATK, b: GUARD })));
    expect(foe(r.battle).loopIndex).toBe(0);
    expect(r.events.at(-1)).toEqual({ kind: 'y-dinh-moi', enemySlot: 1, round: 4, intentId: 'lang-gio', targetSlot: null, loopIndex: 0 });
  });
});

describe('đổi chỗ', () => {
  it('đổi giữa hai ô, ô còn lại giữ lệnh, thứ tự thực hiện theo ô sau hoán đổi', () => {
    const b = three();
    const r = ok(resolveFrozen(b, plan(1, { a: swapWith(2), b: ATK, c: ATK })));
    expect(r.battle.slots).toEqual(['c', 'b', 'a']);
    const actors = r.events.filter((e) => e.kind === 'pet-danh').map((e) => (e as { uid: string }).uid);
    expect(actors).toEqual(['c', 'b']); // c đứng ô trái sau đổi
  });
  it('đổi chỗ khi ô giữa bị khóa: pet mới vào ô giữa nhận đòn kể cả khi pet cũ định đỡ', () => {
    const b = atRound(three(), 3);
    const r = ok(resolveFrozen(b, plan(3, { a: swapWith(1), b: GUARD, c: ATK })));
    // a vào ô giữa, mất lượt → không có giảm; b (Phòng thủ) ở ô trái thoát đòn
    expect(r.events).toContainEqual(expect.objectContaining({ kind: 'dich-danh', uid: 'a', slot: 1, reductionPct: 0, damage: 12 }));
    expect(r.battle.fighters['b']!.hp).toBe(32);
  });
  it('pet đổi vào ô bị khóa mà Phòng thủ (pet kia) lại được giảm', () => {
    const b = atRound(three(), 3);
    // b ở giữa đổi với a: a vào giữa nhưng a giữ lệnh Phòng thủ → nhận 6.
    const r = ok(resolveFrozen(b, plan(3, { a: GUARD, b: swapWith(0), c: ATK })));
    expect(r.battle.slots).toEqual(['b', 'a', 'c']);
    expect(r.events).toContainEqual(expect.objectContaining({ kind: 'dich-danh', uid: 'a', reductionPct: 50, damage: 6 }));
  });
});

describe('tất định và bất biến', () => {
  it('cùng đầu vào → cùng đầu ra (deep equal), chạy nhiều lần', () => {
    const b = atRound(three(), 3);
    const p = plan(3, { a: swapWith(1), b: ATK, c: GUARD });
    const first = resolveRound(b, p, data);
    for (let i = 0; i < 5; i++) expect(resolveRound(b, p, data)).toEqual(first);
  });
  it('kết quả không chia sẻ tham chiếu với đầu vào', () => {
    const b = three();
    const r = ok(resolveRound(b, plan(1, { a: ATK, b: ATK, c: ATK }), data));
    expect(r.battle.fighters).not.toBe(b.fighters);
    expect(r.battle.fighters['a']).not.toBe(b.fighters['a']);
    expect(r.battle.slots).not.toBe(b.slots);
    expect(r.battle.enemies).not.toBe(b.enemies);
    expect(r.battle.enemies[1]).not.toBe(b.enemies[1]);
    expect(r.battle.enemies[1]!.intent).not.toBe(b.enemies[1]!.intent);
  });
  it('từ chối không đổi đầu vào (so JSON)', () => {
    const b = three();
    const before = JSON.stringify(b);
    resolveRound(b, plan(9, { a: ATK }), data);
    expect(JSON.stringify(b)).toBe(before);
  });
});

describe('createBattle', () => {
  const enc = ENCOUNTERS['gap-cu-la-ban']!;
  it('dựng trạng thái đầu trận từ pet và encounter', () => {
    const r = createBattle(enc, [pet('a', 'nam-o', 2, 20), null, pet('c', 'bo-den')], data);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.battle).toEqual({
      encounterId: 'gap-cu-la-ban', round: 1, phase: 'lap-lenh', slots: ['a', null, 'c'],
      fighters: {
        a: { speciesId: 'nam-o', level: 2, hp: 20, maxHp: 36, focus: 0 },
        c: { speciesId: 'bo-den', level: 1, hp: 32, maxHp: 32, focus: 0 },
      },
      enemies: [null, {
        speciesId: 'cu-la-ban', variant: 'thuong', hp: 72, maxHp: 72, loopIndex: 0, playerDamagePct: 100, exposedPct: 100,
        intent: { intentId: 'lang-gio', targetSlot: null },
      }, null],
      spikes: { 0: 0, 1: 0, 2: 0 },
    });
  });
  it('công bố ý định vòng 1 nhắm ô (Nấm Ô: Xòe Tán không ô; Ốc vòng 1 Gom Sức)', () => {
    const r = createBattle(ENCOUNTERS['gap-nam-o']!, [pet('a', 'nam-o'), null, null], data);
    expect(r.ok && foe(r.battle).intent).toEqual({ intentId: 'xoe-tan', targetSlot: null });
  });
  it('kẹp HP vào 0..maxHp', () => {
    const r = createBattle(enc, [pet('a', 'nam-o', 1, 999), pet('b', 'bo-den', 1, -5), null], data);
    expect(r.ok && [r.battle.fighters['a']!.hp, r.battle.fighters['b']!.hp]).toEqual([30, 0]);
  });
  it('từ chối: không pet sống, uid trùng, loài/cấp lạ, encounter lạ', () => {
    const bad = (r: ReturnType<typeof createBattle>) => expect(r.ok).toBe(false);
    bad(createBattle(enc, [null, null, null], data));
    bad(createBattle(enc, [pet('a', 'nam-o', 1, 0), null, null], data));
    bad(createBattle(enc, [pet('a', 'nam-o'), pet('a', 'bo-den'), null], data));
    bad(createBattle(enc, [{ uid: 'x', speciesId: 'rong', level: 1, hp: 5 }, null, null], data));
    bad(createBattle(enc, [{ uid: 'x', speciesId: 'bo-den', level: 2, hp: 5 }, null, null], data));
    bad(createBattle({ ...enc, id: 'khong-co' }, [pet('a', 'nam-o'), null, null], data));
    bad(createBattle({ ...enc, intentLoop: [] }, [pet('a', 'nam-o'), null, null], data));
  });
  it('tất định: hai lần dựng giống nhau', () => {
    const party = [pet('a', 'nam-o'), pet('b', 'bo-den'), null] as const;
    expect(createBattle(enc, party, data)).toEqual(createBattle(enc, party, data));
  });
});
