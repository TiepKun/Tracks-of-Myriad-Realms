import { describe, expect, it } from 'vitest';
import { announceIntent, createBattle, resolveRound } from '../../src/core/combat';
import type { BattleEvent, BattleState, GameData, PetCommand } from '../../src/core/combat';
import { validateData } from '../../src/core/data/validate-data';
import type { EncounterDef, EncounterEnemyDef, IntentDef, Slot } from '../../src/core/data/types';
import { ATK, data as GAME, foe, GUARD, ok, pet, plan, resolveFrozen, SKILL, start, swapWith, withFocus, withFoe } from './util';

// T-134 · luật nhiều địch, Ô Gai, diện rộng, hệ khắc, Giáp Gai (docs/design/M6-hang-re-gai.md §3).

const kinds = (events: readonly BattleEvent[]): string[] => events.map((e) => e.kind);
const atk = (t?: Slot): PetCommand => (t === undefined ? ATK : { kind: 'danh-thuong', targetEnemySlot: t });
const skill = (t?: Slot): PetCommand => (t === undefined ? SKILL : { kind: 'ky-nang', targetEnemySlot: t });
const spiked = (b: BattleState, s: Partial<Record<Slot, number>>): BattleState => ({ ...b, spikes: { 0: 0, 1: 0, 2: 0, ...s } });

/** Dữ liệu thêm ý định thử và một điểm gặp thử. */
function mk(
  enemies: [EncounterEnemyDef | null, EncounterEnemyDef | null, EncounterEnemyDef | null],
  intents: IntentDef[] = [],
  extra: Partial<EncounterDef> = {},
): { d: GameData; enc: EncounterDef } {
  const lead = enemies.find((e) => e !== null) ?? E('nam-o', 1, ['xoe-tan']);
  const enc: EncounterDef = {
    id: 't134', speciesId: lead.speciesId, regionId: 'loi-re', anchorId: 'x', enemyHp: lead.hp, intentLoop: lead.intentLoop,
    tameable: false, requiresFlags: [], enemies, ...extra,
  };
  const d: GameData = {
    ...GAME,
    intents: { ...GAME.intents, ...Object.fromEntries(intents.map((i) => [i.id, i])) },
    encounters: { ...GAME.encounters, t134: enc },
  };
  return { d, enc };
}
const E = (speciesId: string, hp: number, intentLoop: string[], more: Partial<EncounterEnemyDef> = {}): EncounterEnemyDef => ({
  speciesId, hp, intentLoop, ...more,
});

describe('dữ liệu M6', () => {
  it('validateData sạch với điểm gặp tạm của Hang Rễ Gai', () => {
    expect(validateData()).toEqual([]);
  });
  it('quái Nhiễm Gai và boss không thuần hóa được, boss có giáp và hai giai đoạn', () => {
    for (const id of ['hang-cua-re', 'hang-loi-gai', 'hang-hanh-lang', 'hang-me-re']) {
      expect(GAME.encounters[id]).toMatchObject({ tameable: false, elementCounter: true });
    }
    expect(GAME.encounters['hang-me-re']!.enemies![1]).toMatchObject({ variant: 'boss', hp: 250, armor: 2 });
    expect(GAME.species['me-re-nguoc']!.element).toBe('da');
    expect(GAME.encounters['hang-cua-re']!.enemies!.map((e) => e?.variant ?? null)).toEqual(['nhiem-gai', null, 'nhiem-gai']);
  });
  it('gán hệ bốn loài đầu', () => {
    expect(['nam-o', 'oc-bac-thang', 'bo-den', 'cu-la-ban'].map((id) => GAME.species[id]!.element)).toEqual(['mam', 'da', 'hon', 'di-tinh']);
  });
  it('createBattle dựng từng ô địch với ý định đã khóa; trận một địch ở ô giữa', () => {
    const b = start('hang-hanh-lang', [pet('a', 'nam-o'), pet('b', 'bo-den'), null]);
    expect(b.enemies.map((e) => e?.speciesId)).toEqual(['bo-den', 'nam-o', 'bo-den']);
    expect(b.enemies.map((e) => e?.variant)).toEqual(['nhiem-gai', 'nhiem-gai', 'nhiem-gai']);
    expect(b.enemies[0]!.intent).toEqual({ intentId: 'tia-gai', targetSlot: 0 });
    expect(b.enemies[1]!.intent).toEqual({ intentId: 'bao-tu-gai', targetSlot: 1, targetSlots: [1, 2] });
    expect(b.spikes).toEqual({ 0: 0, 1: 0, 2: 0 });
    const one = start('gap-nam-o', [pet('a', 'nam-o'), null, null]);
    expect(one.enemies.map((e) => e !== null)).toEqual([false, true, false]);
  });
  it('createBattle từ chối điểm gặp không địch hoặc địch hỏng', () => {
    const { d, enc } = mk([null, null, null], [], { enemyHp: 1, intentLoop: ['xoe-tan'] });
    expect(createBattle(enc, [pet('a', 'nam-o'), null, null], d).ok).toBe(false);
    const bad = mk([null, E('nam-o', 0, ['xoe-tan']), null]);
    expect(createBattle(bad.enc, [pet('a', 'nam-o'), null, null], bad.d).ok).toBe(false);
    const noIntent = mk([null, E('nam-o', 5, ['khong-co']), null]);
    expect(createBattle(noIntent.enc, [pet('a', 'nam-o'), null, null], noIntent.d).ok).toBe(false);
    const noSpecies = mk([null, E('khong-co', 5, ['xoe-tan']), null]);
    expect(createBattle(noSpecies.enc, [pet('a', 'nam-o'), null, null], noSpecies.d).ok).toBe(false);
  });
});

describe('thứ tự vòng (§3.2)', () => {
  it('đổi chỗ → Ô Gai → lệnh pet trái→phải → địch trái→phải → ý định mới', () => {
    const b0 = start('hang-cua-re', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), pet('c', 'nam-o')]);
    const b = spiked(b0, { 2: 2 });
    // a đổi với b; sau đổi: b ở trái, a ở giữa. c đứng ô phải có gai. Ô trái có b (oc) và c (nam) đều đánh.
    const r = ok(resolveFrozen(b, plan(1, { a: swapWith(1), b: atk(0), c: atk(2) })));
    expect(kinds(r.events)).toEqual([
      'doi-cho', 'o-gai-dam', 'pet-danh', 'pet-danh',
      'dich-danh', 'dich-danh', 'o-gai-dat', 'o-gai-dat', // địch ô trái: Bào Tử Gai vào ô giữa và phải
      'dich-danh', 'dich-danh', 'o-gai-dat', 'o-gai-dat', // địch ô phải
      'y-dinh-moi', 'y-dinh-moi',
    ]);
    const enemyOrder = r.events.filter((e) => e.kind === 'dich-danh').map((e) => (e as { enemySlot: number }).enemySlot);
    expect(enemyOrder).toEqual([0, 0, 2, 2]);
    const petOrder = r.events.filter((e) => e.kind === 'pet-danh').map((e) => (e as { uid: string }).uid);
    expect(petOrder).toEqual(['b', 'c']); // trái → phải sau hoán đổi
    const news = r.events.filter((e) => e.kind === 'y-dinh-moi').map((e) => (e as { enemySlot: number }).enemySlot);
    expect(news).toEqual([0, 2]);
  });

  it('trận chỉ kết thúc khi mọi địch gục: hạ một địch thì địch kia vẫn ra đòn', () => {
    const b = withFoe(start('hang-cua-re', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), null]), { hp: 3 }, 0);
    const r = ok(resolveFrozen(b, plan(1, { a: atk(0), b: atk(2) })));
    expect(r.battle.phase).toBe('lap-lenh');
    expect(foe(r.battle, 0).hp).toBe(0);
    expect(r.events).toContainEqual({ kind: 'dich-guc', enemySlot: 0 });
    expect(r.events.some((e) => e.kind === 'dich-danh' && e.enemySlot === 2)).toBe(true);
    expect(r.events.some((e) => e.kind === 'dich-danh' && e.enemySlot === 0)).toBe(false); // địch gục không ra đòn
    expect(r.events.filter((e) => e.kind === 'y-dinh-moi').map((e) => (e as { enemySlot: number }).enemySlot)).toEqual([2]);
    // địch gục giữ nguyên ý định cũ và loopIndex
    expect(foe(r.battle, 0).intent).toEqual(foe(b, 0).intent);
    expect(foe(r.battle, 0).loopIndex).toBe(0);
  });

  it('hạ cả hai địch cùng vòng: thắng, đúng một lần, các lệnh sau bị hủy', () => {
    let b = withFoe(start('hang-cua-re', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), pet('c', 'nam-o')]), { hp: 3 }, 0);
    b = withFoe(b, { hp: 3 }, 2);
    const r = ok(resolveFrozen(b, plan(1, { a: atk(0), b: atk(2), c: atk(0) })));
    expect(kinds(r.events)).toEqual(['pet-danh', 'dich-guc', 'pet-danh', 'dich-guc', 'thang']);
    expect(r.battle.phase).toBe('thang');
    expect(r.battle.fighters['c']).toEqual(b.fighters['c']);
  });

  it('tất định: cùng đầu vào cho cùng đầu ra, không đổi đầu vào, không chia sẻ tham chiếu', () => {
    const b = start('hang-hanh-lang', [pet('a', 'nam-o'), pet('b', 'bo-den'), pet('c', 'oc-bac-thang')]);
    const p = plan(1, { a: atk(1), b: atk(0), c: atk(2) });
    const first = resolveRound(b, p, GAME);
    for (let i = 0; i < 5; i++) expect(resolveRound(b, p, GAME)).toEqual(first);
    const r = ok(resolveFrozen(b, p));
    expect(r.battle.enemies).not.toBe(b.enemies);
    for (const s of [0, 1, 2] as const) {
      expect(r.battle.enemies[s]).not.toBe(b.enemies[s]);
      expect(r.battle.enemies[s]!.intent).not.toBe(b.enemies[s]!.intent);
    }
    expect(r.battle.spikes).not.toBe(b.spikes);
  });

  it('chống xử lý lặp: gửi lại cùng kế hoạch lên kết quả bị từ chối, kể cả vòng thắng', () => {
    const b = start('hang-cua-re', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), null]);
    const p = plan(1, { a: atk(0), b: atk(2) });
    const r = ok(resolveFrozen(b, p));
    expect(resolveFrozen(r.battle, p).ok).toBe(false);
    const w = withFoe(withFoe(b, { hp: 1 }, 0), { hp: 1 }, 2);
    const won = ok(resolveFrozen(w, p));
    expect(won.battle.phase).toBe('thang');
    const again = resolveFrozen(won.battle, p);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.reason).toMatch(/kết thúc/);
  });
});

describe('chọn mục tiêu (§3.3)', () => {
  const two = () => start('hang-cua-re', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), null]);
  const reason = (r: ReturnType<typeof resolveFrozen>): string => (r.ok ? '' : r.reason);

  it('bắt buộc khi có từ hai địch sống: thiếu targetEnemySlot bị từ chối', () => {
    const r = resolveFrozen(two(), plan(1, { a: ATK, b: atk(2) }));
    expect(r.ok).toBe(false);
    expect(reason(r)).toMatch(/chọn địch/);
    expect(resolveFrozen(two(), plan(1, { a: skill(0), b: atk(2) })).ok).toBe(false); // kỹ năng sát thương cũng cần (Cú có Tập trung 0 nên từ chối sớm)
  });
  it('kỹ năng sát thương cần mục tiêu; kỹ năng đỡ và phòng thủ thì không', () => {
    const b = withFocus(withFocus(two(), 'a', 1), 'b', 1);
    const noTarget = resolveFrozen(b, plan(1, { a: SKILL, b: GUARD }));
    expect(reason(noTarget)).toMatch(/chọn địch/);
    const okR = ok(resolveFrozen(b, plan(1, { a: skill(0), b: SKILL }))); // Ốc: Vỏ Xoắn là kỹ năng đỡ, không cần mục tiêu
    expect(okR.events[0]).toMatchObject({ kind: 'pet-danh', via: 'ky-nang', enemySlot: 0 });
  });
  it('ô địch không hợp lệ, trống hoặc đã gục bị từ chối', () => {
    expect(resolveFrozen(two(), plan(1, { a: atk(1), b: atk(2) })).ok).toBe(false); // ô giữa không có địch
    expect(resolveFrozen(two(), plan(1, { a: { kind: 'danh-thuong', targetEnemySlot: 3 as never }, b: atk(2) })).ok).toBe(false);
    const dead = withFoe(two(), { hp: 0 }, 0);
    expect(resolveFrozen(dead, plan(1, { a: atk(0), b: atk(2) })).ok).toBe(false); // gục từ trước vòng
  });
  it('chỉ còn một địch sống thì bỏ trường được; có trường thì phải đúng địch đó', () => {
    const b = withFoe(two(), { hp: 0 }, 0);
    const r = ok(resolveFrozen(b, plan(1, { a: ATK, b: ATK })));
    expect(r.events.filter((e) => e.kind === 'pet-danh').map((e) => (e as { enemySlot: number }).enemySlot)).toEqual([2, 2]);
    expect(resolveFrozen(b, plan(1, { a: atk(2), b: ATK })).ok).toBe(true);
  });
  it('mục tiêu đã chọn gục trước lượt pet: đánh địch sống trái nhất và phát doi-muc-tieu', () => {
    const b = withFoe(start('hang-hanh-lang', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), pet('c', 'nam-o')]), { hp: 4 }, 1);
    // a hạ địch ô giữa; b và c cùng nhắm ô giữa đã gục → chuyển sang địch trái nhất còn sống (ô trái).
    const r = ok(resolveFrozen(b, plan(1, { a: atk(1), b: atk(1), c: atk(1) })));
    expect(r.events.slice(0, 5)).toEqual([
      { kind: 'pet-danh', uid: 'a', slot: 0, enemySlot: 1, via: 'danh-thuong', damage: 8, enemyHp: 0, focus: 1 },
      { kind: 'dich-guc', enemySlot: 1 },
      { kind: 'doi-muc-tieu', uid: 'b', slot: 1, fromEnemySlot: 1, toEnemySlot: 0 },
      expect.objectContaining({ kind: 'pet-danh', uid: 'b', enemySlot: 0 }),
      { kind: 'doi-muc-tieu', uid: 'c', slot: 2, fromEnemySlot: 1, toEnemySlot: 0 },
    ]);
    expect(r.events[5]).toMatchObject({ kind: 'pet-danh', uid: 'c', enemySlot: 0 });
  });
  it('không đổi mục tiêu khi địch đã chọn vẫn sống; không dùng rng (lặp lại cho cùng kết quả)', () => {
    const b = start('hang-hanh-lang', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), pet('c', 'nam-o')]);
    const p = plan(1, { a: atk(2), b: atk(0), c: atk(1) });
    const r = ok(resolveFrozen(b, p));
    expect(r.events.some((e) => e.kind === 'doi-muc-tieu')).toBe(false);
    expect(r.events.filter((e) => e.kind === 'pet-danh').map((e) => (e as { enemySlot: number }).enemySlot)).toEqual([2, 0, 1]);
    expect(resolveFrozen(b, p)).toEqual(resolveFrozen(b, p));
  });
  it('pet khởi xướng đổi chỗ không cần mục tiêu; pet kia giữ lệnh với mục tiêu của nó', () => {
    const r = ok(resolveFrozen(two(), plan(1, { a: swapWith(1), b: atk(2) })));
    expect(r.battle.slots).toEqual(['b', 'a', null]);
    expect(r.events.filter((e) => e.kind === 'pet-danh')).toHaveLength(1);
  });
});

describe('ý định diện rộng (§3.4)', () => {
  const HAI_T: IntentDef = { id: 'hai-trai', name: 'Hai trái', power: 10, preferSlot: 0, area: 'hai-o' };
  const HAI_G: IntentDef = { id: 'hai-giua', name: 'Hai giữa', power: 10, preferSlot: 1, area: 'hai-o' };
  const HAI_P: IntentDef = { id: 'hai-phai', name: 'Hai phải', power: 10, preferSlot: 2, area: 'hai-o' };
  const NHO: IntentDef = { id: 'hai-nho', name: 'Hai nhỏ', power: 1, preferSlot: 1, area: 'hai-o' };
  const HANG: IntentDef = { id: 'ca-hang', name: 'Cả hàng', power: 10, preferSlot: 1, area: 'ca-hang' };
  const all = [HAI_T, HAI_G, HAI_P, NHO, HANG];
  const trio = () => [pet('a', 'nam-o'), pet('b', 'oc-bac-thang'), pet('c', 'cu-la-ban')] as [ReturnType<typeof pet>, ReturnType<typeof pet>, ReturnType<typeof pet>];
  const fighters = start('gap-nam-o', trio()).fighters;
  const slots: [string, string, string] = ['a', 'b', 'c'];

  it('khóa danh sách ô khi công bố: ô ưu tiên + ô kề phải; ô phải lấy ô kề trái; cả hàng lấy ba ô', () => {
    expect(announceIntent(slots, fighters, HAI_T)).toEqual({ intentId: 'hai-trai', targetSlot: 0, targetSlots: [0, 1] });
    expect(announceIntent(slots, fighters, HAI_G)).toEqual({ intentId: 'hai-giua', targetSlot: 1, targetSlots: [1, 2] });
    expect(announceIntent(slots, fighters, HAI_P)).toEqual({ intentId: 'hai-phai', targetSlot: 2, targetSlots: [1, 2] });
    expect(announceIntent(slots, fighters, HANG)).toEqual({ intentId: 'ca-hang', targetSlot: 1, targetSlots: [0, 1, 2] });
    // ô ưu tiên gục → ô còn HP đầu tiên từ trái, rồi lấy ô kề phải
    const dead = { ...fighters, b: { ...fighters['b']!, hp: 0 } };
    expect(announceIntent(slots, dead, HAI_G)).toEqual({ intentId: 'hai-giua', targetSlot: 0, targetSlots: [0, 1] });
    // ý định một ô không có targetSlots
    expect(announceIntent(slots, fighters, GAME.intents['gio-quat']!)).toEqual({ intentId: 'gio-quat', targetSlot: 1 });
  });

  const fight = (intent: IntentDef, party: ReturnType<typeof trio> | [null | ReturnType<typeof pet>, null | ReturnType<typeof pet>, null | ReturnType<typeof pet>], cmds: Record<string, PetCommand>) => {
    const { d, enc } = mk([null, E('cu-la-ban', 72, [intent.id]), null], all);
    const made = createBattle(enc, party, d);
    if (!made.ok) throw new Error(made.reason);
    return ok(resolveFrozen(made.battle, plan(1, cmds), d));
  };

  it('hai ô: mỗi ô nhận floor(power × 60 / 100); ở ô phải thì lấy ô giữa và phải', () => {
    const l = fight(HAI_T, trio(), { a: ATK, b: ATK, c: ATK });
    expect(l.events.filter((e) => e.kind === 'dich-danh').map((e) => [(e as { slot: number }).slot, (e as { power: number }).power, (e as { damage: number }).damage])).toEqual([[0, 6, 6], [1, 6, 6]]);
    const rt = fight(HAI_P, trio(), { a: ATK, b: ATK, c: ATK });
    expect(rt.events.filter((e) => e.kind === 'dich-danh').map((e) => (e as { slot: number }).slot)).toEqual([1, 2]);
    expect(rt.battle.fighters['a']!.hp).toBe(30); // ô trái không bị
  });
  it('cả hàng: mỗi ô nhận floor(power × 40 / 100)', () => {
    const r = fight(HANG, trio(), { a: ATK, b: ATK, c: ATK });
    expect(r.events.filter((e) => e.kind === 'dich-danh').map((e) => [(e as { slot: number }).slot, (e as { damage: number }).damage])).toEqual([[0, 4], [1, 4], [2, 4]]);
  });
  it('sàn tối thiểu 1 mỗi ô', () => {
    const r = fight(NHO, trio(), { a: ATK, b: ATK, c: ATK });
    expect(r.events.filter((e) => e.kind === 'dich-danh').map((e) => (e as { damage: number }).damage)).toEqual([1, 1]);
  });
  it('phòng thủ tính riêng từng ô', () => {
    const r = fight(HANG, trio(), { a: GUARD, b: ATK, c: GUARD });
    expect(r.events.filter((e) => e.kind === 'dich-danh').map((e) => [(e as { slot: number }).slot, (e as { reductionPct: number }).reductionPct, (e as { damage: number }).damage])).toEqual([[0, 50, 2], [1, 0, 4], [2, 50, 2]]);
  });
  it('ô trống hoặc pet đã gục: sự kiện truot cho ô đó', () => {
    const r = fight(HANG, [pet('a', 'nam-o'), null, pet('c', 'cu-la-ban')], { a: ATK, c: ATK });
    expect(r.events).toContainEqual({ kind: 'truot', enemySlot: 1, intentId: 'ca-hang', slot: 1 });
    expect(r.events.filter((e) => e.kind === 'dich-danh')).toHaveLength(2);
    const r2 = fight(HANG, [pet('a', 'nam-o'), pet('b', 'oc-bac-thang', 1, 0), pet('c', 'cu-la-ban')], { a: ATK, c: ATK });
    expect(r2.events).toContainEqual({ kind: 'truot', enemySlot: 1, intentId: 'ca-hang', slot: 1 });
  });
  it('y-dinh-moi mang theo targetSlots của ý định khóa', () => {
    const { d, enc } = mk([null, E('cu-la-ban', 72, ['lang-gio', 'ca-hang']), null], all);
    const made = createBattle(enc, trio(), d);
    if (!made.ok) throw new Error(made.reason);
    const r = ok(resolveFrozen(made.battle, plan(1, { a: ATK, b: ATK, c: ATK }), d));
    expect(r.events.at(-1)).toEqual({ kind: 'y-dinh-moi', enemySlot: 1, round: 2, intentId: 'ca-hang', targetSlot: 1, targetSlots: [0, 1, 2], loopIndex: 1 });
    expect(foe(r.battle).intent.targetSlots).toEqual([0, 1, 2]);
  });
  it('pet gục giữa đòn diện rộng: sự kiện pet-guc đúng ô, đòn tiếp theo vẫn tới ô còn lại', () => {
    const r = fight(HANG, [pet('a', 'nam-o', 1, 3), pet('b', 'oc-bac-thang'), pet('c', 'cu-la-ban')], { a: ATK, b: ATK, c: ATK });
    const e = r.events.filter((x) => x.kind === 'dich-danh' || x.kind === 'pet-guc').map((x) => [x.kind, (x as { slot: number }).slot]);
    expect(e).toEqual([['dich-danh', 0], ['pet-guc', 0], ['dich-danh', 1], ['dich-danh', 2]]);
  });
});

describe('Ô Gai (§3.5)', () => {
  const party3 = () => [pet('a', 'nam-o'), pet('b', 'bo-den'), pet('c', 'oc-bac-thang')] as [ReturnType<typeof pet>, ReturnType<typeof pet>, ReturnType<typeof pet>];
  const loi = () => withFoe(start('hang-loi-gai', party3()), { hp: 200, maxHp: 200 });

  it('ý định o-gai đặt gai lên ô đã khóa 2 vòng, kèm sự kiện o-gai-dat', () => {
    const r = ok(resolveFrozen(loi(), plan(1, { a: ATK, b: ATK, c: ATK })));
    expect(r.events).toContainEqual({ kind: 'dich-chuan-bi', enemySlot: 1, intentId: 'gai-o-trai' });
    expect(r.events).toContainEqual({ kind: 'o-gai-dat', enemySlot: 1, slot: 0, rounds: 2 });
    expect(r.battle.spikes).toEqual({ 0: 2, 1: 0, 2: 0 });
    expect(foe(r.battle).intent).toEqual({ intentId: 'gai-o-giua', targetSlot: 1 });
  });
  it('vòng sau pet trên ô gai mất 10% HP tối đa (tối thiểu 1) và gai bớt một vòng; hết thì o-gai-het', () => {
    let r = ok(resolveFrozen(loi(), plan(1, { a: ATK, b: ATK, c: ATK })));
    r = ok(resolveFrozen(r.battle, plan(2, { a: ATK, b: ATK, c: ATK })));
    expect(r.events[0]).toEqual({ kind: 'o-gai-dam', uid: 'a', slot: 0, damage: 3, hp: 27 }); // 10% của 30
    expect(r.battle.spikes).toEqual({ 0: 1, 1: 2, 2: 0 });
    expect(r.battle.fighters['a']!.hp).toBe(27);
    r = ok(resolveFrozen(r.battle, plan(3, { a: ATK, b: ATK, c: ATK })));
    expect(kinds(r.events).slice(0, 3)).toEqual(['o-gai-dam', 'o-gai-het', 'o-gai-dam']);
    expect(r.events[1]).toEqual({ kind: 'o-gai-het', slot: 0 });
    expect(r.battle.spikes).toEqual({ 0: 0, 1: 1, 2: 2 });
  });
  it('sàn tối thiểu 1 HP khi 10% làm tròn xuống dưới 1', () => {
    const b = spiked(withFoe(start('hang-loi-gai', [pet('a', 'bo-den'), null, null]), { hp: 200, maxHp: 200 }), { 0: 2 });
    const small = { ...b, fighters: { a: { ...b.fighters['a']!, maxHp: 9, hp: 9 } } };
    expect(ok(resolveFrozen(small, plan(1, { a: ATK }))).events[0]).toMatchObject({ kind: 'o-gai-dam', damage: 1, hp: 8 });
  });
  it('đặt lại lên ô đang có gai thì làm mới về 2, không cộng dồn', () => {
    const r = ok(resolveFrozen(spiked(loi(), { 0: 2 }), plan(1, { a: ATK, b: ATK, c: ATK })));
    expect(kinds(r.events).slice(0, 1)).toEqual(['o-gai-dam']);
    expect(r.battle.spikes[0]).toBe(2);
    const r2 = ok(resolveFrozen(spiked(loi(), { 0: 1 }), plan(1, { a: ATK, b: ATK, c: ATK })));
    expect(kinds(r2.events).slice(0, 2)).toEqual(['o-gai-dam', 'o-gai-het']); // hết gai cũ rồi mới đặt lại
    expect(r2.battle.spikes[0]).toBe(2);
  });
  it('Ô Gai nằm trên ô: đổi chỗ xong mới tính gai, nên pet đổi vào ô gai mất HP, pet đổi ra thì không', () => {
    const b = spiked(loi(), { 0: 2 });
    // a ở ô trái (có gai) đổi với b ở ô giữa: b vào ô gai, a ra khỏi gai.
    const r = ok(resolveFrozen(b, plan(1, { a: swapWith(1), b: ATK, c: ATK })));
    expect(r.events[0]).toMatchObject({ kind: 'doi-cho' });
    expect(r.events[1]).toMatchObject({ kind: 'o-gai-dam', uid: 'b', slot: 0, damage: 3 }); // Bọ Đèn 32 HP → 3
    expect(r.battle.fighters['a']!.hp).toBe(30);
    expect(r.battle.fighters['b']!.hp).toBe(29);
  });
  it('pet đã gục trên ô gai không bị đâm nhưng gai vẫn hết vòng', () => {
    const b = spiked(loi(), { 0: 1 });
    const dead = { ...b, fighters: { ...b.fighters, a: { ...b.fighters['a']!, hp: 0 } } };
    const r = ok(resolveFrozen(dead, plan(1, { b: ATK, c: ATK })));
    expect(r.events.some((e) => e.kind === 'o-gai-dam')).toBe(false);
    expect(r.events[0]).toEqual({ kind: 'o-gai-het', slot: 0 });
  });
  it('pet gục vì gai: sự kiện pet-guc ngay sau o-gai-dam; lệnh của nó bị hủy', () => {
    const b = spiked(loi(), { 0: 2 });
    const weak = { ...b, fighters: { ...b.fighters, a: { ...b.fighters['a']!, hp: 2 } } };
    const r = ok(resolveFrozen(weak, plan(1, { a: ATK, b: ATK, c: ATK })));
    expect(r.events.slice(0, 2)).toEqual([
      { kind: 'o-gai-dam', uid: 'a', slot: 0, damage: 3, hp: 0 },
      { kind: 'pet-guc', uid: 'a', slot: 0 },
    ]);
    expect(r.events.filter((e) => e.kind === 'pet-danh').map((e) => (e as { uid: string }).uid)).toEqual(['b', 'c']);
  });
  it('gai hạ pet cuối thì thua ngay, địch không ra đòn', () => {
    const b = spiked(loi(), { 0: 2 });
    const solo = start('hang-loi-gai', [pet('a', 'nam-o', 1, 2), null, null]);
    const r = ok(resolveFrozen(spiked(solo, { 0: 2 }), plan(1, { a: ATK })));
    expect(kinds(r.events)).toEqual(['o-gai-dam', 'pet-guc', 'thua']);
    expect(r.battle.phase).toBe('thua');
    expect(b.phase).toBe('lap-lenh');
  });
  it('Lõi Gai quay vòng đặt gai trái → giữa → phải', () => {
    let r = ok(resolveFrozen(loi(), plan(1, { a: ATK, b: ATK, c: ATK })));
    const placed: number[] = [];
    placed.push(...r.events.flatMap((e) => (e.kind === 'o-gai-dat' ? [e.slot] : [])));
    for (let round = 2; round <= 4; round++) {
      r = ok(resolveFrozen(r.battle, plan(round, { a: ATK, b: ATK, c: ATK })));
      placed.push(...r.events.flatMap((e) => (e.kind === 'o-gai-dat' ? [e.slot] : [])));
    }
    expect(placed).toEqual([0, 1, 2, 0]);
  });
  it('ý định diện rộng kèm Ô Gai (Gai Tràn) đặt gai lên đúng các ô đã khóa', () => {
    const boss = start('hang-me-re', [pet('a', 'nam-o'), pet('b', 'bo-den'), pet('c', 'oc-bac-thang')]);
    const b = { ...withFoe(boss, { intent: announceIntent(boss.slots, boss.fighters, GAME.intents['gai-tran']!) }), };
    const r = ok(resolveFrozen(b, plan(1, { a: ATK, b: ATK, c: ATK })));
    expect(r.events.filter((e) => e.kind === 'o-gai-dat').map((e) => (e as { slot: number }).slot)).toEqual([1, 2]);
    expect(r.battle.spikes).toEqual({ 0: 0, 1: 2, 2: 2 });
  });
});

describe('hệ khắc (§3.6)', () => {
  const duel = (petSpecies: string, foeSpecies: string, elementCounter: boolean, level = 1) => {
    const { d, enc } = mk([null, E(foeSpecies, 60, ['xoe-tan']), null], [], { elementCounter });
    const made = createBattle(enc, [pet('a', petSpecies, level), null, null], d);
    if (!made.ok) throw new Error(made.reason);
    return { d, b: made.battle };
  };
  it('vòng khắc Mầm › Đá › Hồn › Dị Tinh › Gió › Mầm', async () => {
    const { ELEMENT_BEATS, elementBeats } = await import('../../src/core/data/elements');
    expect(ELEMENT_BEATS).toEqual({ mam: 'da', da: 'hon', hon: 'di-tinh', 'di-tinh': 'gio', gio: 'mam' });
    expect(elementBeats('mam', 'da')).toBe(true);
    expect(elementBeats('da', 'mam')).toBe(false); // không có hệ số giảm, cũng không khắc ngược
    expect(elementBeats(undefined, 'da')).toBe(false);
    expect(elementBeats('gio', undefined)).toBe(false);
  });
  it('đòn khắc hệ nhân ×150 làm tròn xuống: Nấm Ô 6 → 9 lên Ốc; Bọ Đèn 7 → 10 lên Cú', () => {
    const a = duel('nam-o', 'oc-bac-thang', true);
    expect(ok(resolveFrozen(a.b, plan(1, { a: ATK }), a.d)).events[0]).toMatchObject({ kind: 'pet-danh', damage: 9, elementCounter: true });
    const b = duel('bo-den', 'cu-la-ban', true);
    expect(ok(resolveFrozen(b.b, plan(1, { a: ATK }), b.d)).events[0]).toMatchObject({ damage: 10, elementCounter: true }); // floor(7×1,5)
  });
  it('kỹ năng sát thương cũng khắc hệ (Tia Đèn 10 → 15)', () => {
    const { d, b } = duel('bo-den', 'cu-la-ban', true);
    const r = ok(resolveFrozen(withFocus(b, 'a', 1), plan(1, { a: SKILL }), d));
    expect(r.events[0]).toMatchObject({ via: 'ky-nang', damage: 15, elementCounter: true });
  });
  it('không khắc thì không đổi sát thương và sự kiện không có elementCounter', () => {
    const { d, b } = duel('oc-bac-thang', 'nam-o', true); // Đá không khắc Mầm
    const e = ok(resolveFrozen(b, plan(1, { a: ATK }), d)).events[0]!;
    expect(e).toMatchObject({ damage: 7 });
    expect('elementCounter' in e).toBe(false);
  });
  it('tính sau các hệ số hiện có: lộ điểm yếu ×150 rồi hệ khắc ×150', () => {
    const { d, b } = duel('nam-o', 'oc-bac-thang', true);
    const r = ok(resolveFrozen(withFoe(b, { exposedPct: 150 }), plan(1, { a: ATK }), d));
    expect(r.events[0]).toMatchObject({ damage: 13 }); // floor(6×1,5)=9 rồi floor(9×1,5)=13
    const half = ok(resolveFrozen(withFoe(b, { playerDamagePct: 50 }), plan(1, { a: ATK }), d));
    expect(half.events[0]).toMatchObject({ damage: 4 }); // floor(6×0,5)=3 rồi floor(3×1,5)=4
  });
  it('điểm gặp không bật elementCounter (mọi trận M1–M5) không có hệ khắc, dù loài có hệ', () => {
    const { d, b } = duel('nam-o', 'oc-bac-thang', false);
    expect(ok(resolveFrozen(b, plan(1, { a: ATK }), d)).events[0]).toMatchObject({ damage: 6 });
    const cu = start('gap-cu-la-ban', [pet('a', 'bo-den'), null, null]);
    expect(ok(resolveFrozen(cu, plan(1, { a: ATK }))).events[0]).toMatchObject({ damage: 7 });
  });
  it('quái Nhiễm Gai giữ hệ loài gốc', () => {
    const b = start('hang-cua-re', [pet('a', 'cu-la-ban'), pet('b', 'oc-bac-thang'), null]);
    // Ốc (Đá) khắc Hồn, không khắc Mầm: đánh Nấm Ô NG = 7. Nấm Ô (Mầm) khắc Đá chứ không khắc Mầm.
    const r = ok(resolveFrozen(b, plan(1, { a: atk(0), b: atk(2) })));
    expect(r.events.filter((e) => e.kind === 'pet-danh').map((e) => (e as { damage: number }).damage)).toEqual([8, 7]);
  });
});

describe('Giáp Gai và boss Mẹ Rễ Ngược (§3.7)', () => {
  const boss = (party: [ReturnType<typeof pet> | null, ReturnType<typeof pet> | null, ReturnType<typeof pet> | null] = [pet('a', 'nam-o'), null, null]) =>
    start('hang-me-re', party);

  it('trạng thái đầu: HP 250 (T-137), giáp 2, giai đoạn 1, hệ Đá, ý định Rước Rễ', () => {
    const b = boss();
    expect(foe(b)).toMatchObject({ speciesId: 'me-re-nguoc', variant: 'boss', hp: 250, maxHp: 250, armor: 2, phase: 1, exposedRounds: 0 });
    expect(foe(b).intent).toEqual({ intentId: 'ruoc-re', targetSlot: 0 });
  });
  it('đòn khắc hệ bớt một mảnh giáp (mat-giap); đòn không khắc thì không', () => {
    const r = ok(resolveFrozen(boss([pet('a', 'nam-o'), pet('b', 'bo-den'), null]), plan(1, { a: ATK, b: ATK })));
    expect(r.events.filter((e) => e.kind === 'mat-giap')).toEqual([{ kind: 'mat-giap', enemySlot: 1, armor: 1 }]); // chỉ Nấm Ô (Mầm) khắc Đá
    expect(foe(r.battle).armor).toBe(1);
    expect(foe(r.battle).hp).toBe(250 - 9 - 7);
  });
  it('vỡ giáp: vo-giap, boss bỏ ý định kế tiếp thành Choáng, chịu ×150 trong 2 vòng', () => {
    let b = boss();
    let r = ok(resolveFrozen(b, plan(1, { a: ATK })));
    expect(foe(r.battle).armor).toBe(1);
    r = ok(resolveFrozen(r.battle, plan(2, { a: ATK })));
    expect(r.events.slice(0, 4)).toEqual([
      expect.objectContaining({ kind: 'pet-danh', damage: 9, elementCounter: true }),
      { kind: 'mat-giap', enemySlot: 1, armor: 0 },
      { kind: 'vo-giap', enemySlot: 1 },
      expect.objectContaining({ kind: 'dich-chuan-bi', intentId: 'gai-tran' }), // vòng này boss vẫn ra ý định đã khóa
    ]);
    expect(foe(r.battle).armor).toBe(0);
    expect(foe(r.battle).intent).toEqual({ intentId: 'choang', targetSlot: null });
    expect(foe(r.battle)).toMatchObject({ exposedPct: 150, exposedRounds: 2 });
    expect(r.events.at(-1)).toEqual({ kind: 'y-dinh-moi', enemySlot: 1, round: 3, intentId: 'choang', targetSlot: null, loopIndex: 2 });
    // Vòng 3: boss choáng; đòn người chơi 6 → 9 (lộ) → 13 (khắc hệ)
    const r3 = ok(resolveFrozen(r.battle, plan(3, { a: ATK })));
    expect(r3.events).toContainEqual({ kind: 'dich-choang', enemySlot: 1 });
    expect(r3.events.some((e) => e.kind === 'dich-danh' || e.kind === 'dich-chuan-bi')).toBe(false);
    expect(r3.events.find((e) => e.kind === 'pet-danh')).toMatchObject({ damage: 13 });
    expect(foe(r3.battle)).toMatchObject({ exposedPct: 150, exposedRounds: 1 });
    expect(foe(r3.battle).intent.intentId).toBe('ruoc-re'); // vòng ý định tiếp tục, Đập Rễ đã bị bỏ
    // Vòng 4: vẫn lộ (vòng lộ thứ hai), boss ra đòn lại. Vòng 5: hết lộ.
    const r4 = ok(resolveFrozen(r3.battle, plan(4, { a: ATK })));
    expect(r4.events.find((e) => e.kind === 'pet-danh')).toMatchObject({ damage: 13 });
    expect(r4.events.some((e) => e.kind === 'dich-danh')).toBe(true);
    expect(foe(r4.battle)).toMatchObject({ exposedPct: 100, exposedRounds: 0 });
    const r5 = ok(resolveFrozen(r4.battle, plan(5, { a: ATK })));
    expect(r5.events.find((e) => e.kind === 'pet-danh')).toMatchObject({ damage: 9 });
    b = r5.battle;
    expect(foe(b).armor).toBe(0); // giáp không tự hồi
    expect(r5.events.some((e) => e.kind === 'mat-giap' || e.kind === 'vo-giap')).toBe(false);
  });
  it('vỡ giáp trong cùng vòng thắng thì không cần xử lý choáng', () => {
    const b = withFoe(boss(), { hp: 5, armor: 1 });
    const r = ok(resolveFrozen(b, plan(1, { a: ATK })));
    expect(r.battle.phase).toBe('thang');
    expect(r.events.some((e) => e.kind === 'vo-giap' || e.kind === 'mat-giap')).toBe(false);
  });
  it('đổi giai đoạn một lần ở HP ≤ 50%: giáp hồi về 2, vòng ý định giai đoạn 2 bắt đầu từ đầu', () => {
    const b = withFoe(boss(), { hp: 129 }); // 250 → ngưỡng 125
    const r = ok(resolveFrozen(b, plan(1, { a: ATK })));
    expect(foe(r.battle).hp).toBe(120);
    expect(r.events.slice(0, 4)).toEqual([
      expect.objectContaining({ kind: 'pet-danh', enemySlot: 1, damage: 9 }),
      { kind: 'mat-giap', enemySlot: 1, armor: 1 },
      { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 },
      expect.objectContaining({ kind: 'dich-danh', intentId: 'ruoc-re' }), // ý định đã khóa của vòng này vẫn chạy
    ]);
    expect(foe(r.battle)).toMatchObject({ phase: 2, armor: 2, loopIndex: 0 });
    expect(foe(r.battle).intent).toEqual({ intentId: 'quet-re', targetSlot: 0, targetSlots: [0, 1, 2] });
    expect(r.events.at(-1)).toMatchObject({ kind: 'y-dinh-moi', intentId: 'quet-re', loopIndex: 0, targetSlots: [0, 1, 2] });
    // Một lần duy nhất: tiếp tục đánh không phát lại; vòng ý định giai đoạn 2 chạy Quét Rễ → Gai Tràn → Đập Rễ → Quét Rễ
    let cur = r.battle;
    const seen: string[] = [];
    for (let round = 2; round <= 5 && cur.phase === 'lap-lenh'; round++) {
      const rr = ok(resolveFrozen(cur, plan(round, { a: GUARD })));
      expect(rr.events.some((e) => e.kind === 'doi-giai-doan')).toBe(false);
      seen.push(foe(cur).intent.intentId);
      cur = rr.battle;
    }
    expect(seen).toEqual(['quet-re', 'gai-tran', 'dap-re', 'quet-re']);
  });
  it('giáp chỉ hồi một lần: sau giai đoạn 2 vỡ giáp thì giáp ở 0 và không hồi lại', () => {
    const b = withFoe(boss(), { hp: 40, phase: 2, armor: 1 });
    const r = ok(resolveFrozen(b, plan(1, { a: ATK })));
    expect(r.events).toContainEqual({ kind: 'vo-giap', enemySlot: 1 });
    expect(r.events.some((e) => e.kind === 'doi-giai-doan')).toBe(false);
    expect(foe(r.battle)).toMatchObject({ armor: 0, phase: 2 });
  });
  it('HP vượt ngưỡng sau khi đã ở giai đoạn 2 không đổi gì; địch không có giai đoạn không đổi', () => {
    const b = start('hang-hanh-lang', [pet('a', 'nam-o'), pet('b', 'oc-bac-thang'), null]);
    const low = withFoe(b, { hp: 3 }, 1);
    const r = ok(resolveFrozen(low, plan(1, { a: atk(1), b: atk(0) })));
    expect(r.events.some((e) => e.kind === 'doi-giai-doan')).toBe(false);
    expect(foe(r.battle, 0).phase).toBeUndefined();
  });
  it('Lõi Gai: giáp 0 (không mat-giap), HP 24', () => {
    const b = start('hang-loi-gai', [pet('a', 'nam-o'), null, null]);
    expect(foe(b)).toMatchObject({ speciesId: 'loi-gai', hp: 24, armor: 0 });
    const r = ok(resolveFrozen(b, plan(1, { a: ATK })));
    expect(r.events.some((e) => e.kind === 'mat-giap' || e.kind === 'vo-giap')).toBe(false);
  });
  it('trận boss chạy tới kết thúc với đội Nấm Ô + Cú + Ốc, không lỗi, tất định', () => {
    const run = () => {
      let b = boss([pet('a', 'nam-o', 2), pet('b', 'cu-la-ban', 2), pet('c', 'oc-bac-thang', 2)]);
      const log: string[] = [];
      for (let i = 0; i < 60 && b.phase === 'lap-lenh'; i++) {
        const cmds: Record<string, PetCommand> = {};
        for (const uid of b.slots) {
          if (uid === null || b.fighters[uid]!.hp <= 0) continue;
          cmds[uid] = b.fighters[uid]!.focus >= 1 ? { kind: 'ky-nang' } : { kind: 'danh-thuong' };
        }
        const r = ok(resolveFrozen(b, plan(b.round, cmds)));
        log.push(...kinds(r.events));
        b = r.battle;
      }
      return { phase: b.phase, round: b.round, log };
    };
    const first = run();
    expect(['thang', 'thua']).toContain(first.phase);
    expect(first.log).toContain('mat-giap');
    expect(run()).toEqual(first);
  });
});

describe('tương thích giao diện lõi', () => {
  it('lệnh có targetEnemySlot ở trận một địch vẫn hợp lệ (trường tùy chọn)', () => {
    const b = start('gap-nam-o', [pet('a', 'nam-o'), null, null]);
    expect(resolveFrozen(b, plan(1, { a: atk(1) })).ok).toBe(true);
    expect(resolveFrozen(b, plan(1, { a: atk(0) })).ok).toBe(false); // ô trái không có địch
  });
});
