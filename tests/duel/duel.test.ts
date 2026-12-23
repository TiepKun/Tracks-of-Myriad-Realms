import { describe, expect, it } from 'vitest';
import { GAME_DATA as d } from '../../src/core/combat';
import { createDuel, DUEL_RULES, resolveTurn } from '../../src/core/duel';
import type { DuelCommand, DuelEvent, DuelRules, DuelState } from '../../src/core/duel';
import { deepFreeze } from '../combat/util';
import { begin, masher, pet, run, thinker } from './sim';

// T-158. Luật trận 1v1. Người dùng chốt: 3 pet, 1v1, đổi pet mất lượt. Phần còn lại là đề xuất (DUEL_RULES).

const ATK: DuelCommand = { kind: 'danh-thuong' };
const SKILL: DuelCommand = { kind: 'ky-nang' };
const GUARD: DuelCommand = { kind: 'phong-thu' };
const to = (uid: string): DuelCommand => ({ kind: 'doi-pet', uid });
const TEAM = () => [pet('nam-o', 2), pet('cu-la-ban'), pet('oc-bac-thang')];

function go(s: DuelState, command: DuelCommand, rules?: DuelRules): { duel: DuelState; events: DuelEvent[] } {
  const r = resolveTurn(deepFreeze(structuredClone(s)), { turn: s.turn, command }, d, rules);
  if (!r.ok) throw new Error(r.reason);
  return r;
}
const why = (s: DuelState, command: DuelCommand, turn = s.turn): string => {
  const r = resolveTurn(s, { turn, command }, d);
  return r.ok ? 'được nhận' : r.reason;
};
const kinds = (e: DuelEvent[]): string[] => e.map((x) => x.kind);
/** Vá trạng thái: ý định địch, HP pet, HP địch, gai. */
function patch(s: DuelState, p: { intentId?: string; hp?: Record<string, number>; foe?: Partial<DuelState['foes'][0]>; spikes?: number }): DuelState {
  const n = structuredClone(s);
  const f = n.foes[n.foeIndex]!;
  if (p.intentId) f.intentId = p.intentId;
  Object.assign(f, p.foe);
  for (const [uid, hp] of Object.entries(p.hp ?? {})) n.fighters[uid]!.hp = hp;
  if (p.spikes !== undefined) n.spikes = p.spikes;
  return n;
}

describe('dựng trận', () => {
  it('nhận 1–3 pet, pet đầu tiên còn HP vào sân', () => {
    const s = begin('gap-oc', [pet('nam-o', 1, 0), pet('cu-la-ban')]);
    expect(s).toMatchObject({ turn: 1, phase: 'lap-lenh', active: 'cu-la-ban', team: ['nam-o', 'cu-la-ban'], foeIndex: 0 });
  });
  it('từ chối đội rỗng, quá ba pet, trùng pet, cả đội gục', () => {
    const enc = d.encounters['gap-oc']!;
    for (const team of [[], [...TEAM(), pet('bo-den')], [pet('nam-o'), pet('nam-o')], [pet('nam-o', 1, 0)]]) {
      expect(createDuel(enc, team, d).ok).toBe(false);
    }
  });
});

describe('đổi pet', () => {
  it('mất lượt: pet vừa vào nhận đòn đã báo, địch không mất HP, pet ra nghỉ giữ HP và Tập trung', () => {
    let s = begin('gap-oc', TEAM());
    s = go(patch(s, { intentId: 'gom-suc' }), ATK).duel;
    s = patch(s, { intentId: 'huc-vo' });
    const before = s.foes[0]!.hp;
    const { duel, events } = go(s, to('oc-bac-thang'));
    const hit = events.find((e) => e.kind === 'dich-danh')!;
    expect(kinds(events).slice(0, 2)).toEqual(['doi-pet', 'dich-danh']);
    expect(hit).toMatchObject({ uid: 'oc-bac-thang', damage: d.intents['huc-vo']!.power });
    expect(duel.foes[0]!.hp).toBe(before);
    expect(duel.active).toBe('oc-bac-thang');
    expect(duel.fighters['nam-o']).toEqual(s.fighters['nam-o']);
    expect(duel.fighters['nam-o']!.focus).toBe(1);
  });
  it('từ chối đổi sang pet đang đứng, pet gục, pet ngoài đội', () => {
    const s = patch(begin('gap-oc', TEAM()), { hp: { 'oc-bac-thang': 0 } });
    expect(why(s, to('nam-o'))).toMatch(/đang đứng sân/);
    expect(why(s, to('oc-bac-thang'))).toMatch(/đã gục/);
    expect(why(s, to('bo-den'))).toMatch(/không có trong đội/);
  });
  it('swapCostsTurn false: đổi xong được ra lệnh, ý định giữ nguyên', () => {
    const s = begin('gap-oc', TEAM());
    const { duel, events } = go(s, to('cu-la-ban'), { ...DUEL_RULES, swapCostsTurn: false });
    expect(kinds(events)).toEqual(['doi-pet']);
    expect(duel.foes).toEqual(s.foes);
    expect(duel.phase).toBe('lap-lenh');
  });
});

describe('pet gục', () => {
  const ko = () => go(patch(begin('gap-oc', TEAM()), { intentId: 'huc-vo', hp: { 'nam-o': 1 } }), ATK).duel;
  it('chờ chọn pet thay; chỉ nhận lệnh đưa pet vào', () => {
    const s = ko();
    expect(s.phase).toBe('chon-pet');
    expect(why(s, ATK)).toMatch(/Hãy chọn pet khác/);
  });
  it('pet thay vào không mất lượt; freeReplacement false thì địch đánh ngay', () => {
    const s = patch(ko(), { intentId: 'huc-vo' });
    const free = go(s, to('cu-la-ban'));
    expect(kinds(free.events)).toEqual(['doi-pet']);
    expect(free.duel).toMatchObject({ phase: 'lap-lenh', active: 'cu-la-ban' });
    expect(kinds(go(s, to('cu-la-ban'), { ...DUEL_RULES, freeReplacement: false }).events)).toContain('dich-danh');
  });
  it('thua khi pet cuối cùng gục, sau đó không nhận lệnh', () => {
    const s = patch(begin('gap-oc', TEAM()), { intentId: 'huc-vo', hp: { 'nam-o': 1, 'cu-la-ban': 0, 'oc-bac-thang': 0 } });
    const r = go(s, ATK);
    expect(r.duel.phase).toBe('thua');
    expect(r.events.at(-1)).toEqual({ kind: 'thua' });
    expect(why(r.duel, ATK)).toMatch(/đã kết thúc/);
  });
});

describe('lệnh', () => {
  it('đánh thường được 1 Tập trung (tối đa 2), kỹ năng tốn 1, chưa có thì bị từ chối', () => {
    let s = begin('gap-cu-la-ban', [pet('cu-la-ban')]);
    expect(why(s, SKILL)).toMatch(/Tập trung/);
    for (const want of [1, 2, 2]) { s = go(patch(s, { intentId: 'lang-gio' }), ATK).duel; expect(s.fighters['cu-la-ban']!.focus).toBe(want); }
    expect(go(s, SKILL).duel.fighters['cu-la-ban']!.focus).toBe(1);
  });
  it('phòng thủ giảm nửa sát thương; Vỏ Xoắn phản đòn', () => {
    const power = d.intents['huc-vo']!.power;
    const s = patch(begin('gap-oc', [pet('oc-bac-thang')]), { intentId: 'huc-vo' });
    expect(go(s, GUARD).events.find((e) => e.kind === 'dich-danh')).toMatchObject({ damage: Math.floor(power / 2) });
    s.fighters['oc-bac-thang']!.focus = 1;
    expect(go(s, SKILL).events.find((e) => e.kind === 'phan-don')).toMatchObject({ damage: 4 });
  });
  it('gửi lại cùng lệnh bị từ chối vì lượt đã đổi', () => {
    const s = begin('gap-oc', TEAM());
    expect(why(go(s, ATK).duel, ATK, s.turn)).toMatch(/Lệnh thuộc lượt 1/);
  });
});

describe('nhiều địch', () => {
  it('ra lần lượt; hạ địch thì địch kế vào và không đánh trong lượt đó; hạ hết là thắng', () => {
    let s = begin('hang-cua-re', TEAM());
    expect(s.foes).toHaveLength(2);
    let r = go(patch(s, { foe: { hp: 1 } }), ATK);
    expect(kinds(r.events)).toEqual(['pet-danh', 'dich-guc', 'dich-vao', 'y-dinh-moi']);
    s = r.duel;
    expect(s).toMatchObject({ foeIndex: 1, phase: 'lap-lenh' });
    r = go(patch(s, { foe: { hp: 1 } }), ATK);
    expect(r.duel.phase).toBe('thang');
  });
});

describe('gai và đòn diện rộng', () => {
  it('gai bám sân đâm pet vừa vào 10% HP, rồi hết sau 2 lượt', () => {
    let s = go(begin('hang-loi-gai', TEAM()), GUARD).duel;
    expect(s.spikes).toBe(2);
    s = patch(s, { intentId: 'lang-gio' });
    const r = go(s, to('oc-bac-thang'));
    expect(r.events[1]).toMatchObject({ kind: 'gai-dam', uid: 'oc-bac-thang', damage: 3 });
    expect(r.duel.spikes).toBe(1);
    const last = go(patch(r.duel, { intentId: 'lang-gio' }), GUARD);
    expect(last.duel.spikes).toBe(0);
    expect(kinds(last.events)).toContain('gai-het');
  });
  it('pet thay vào gục vì gai: chọn tiếp, hết pet thì thua, địch không đánh thêm', () => {
    const base = patch(begin('hang-loi-gai', TEAM()), { spikes: 2, hp: { 'nam-o': 0, 'cu-la-ban': 1, 'oc-bac-thang': 9 } });
    base.phase = 'chon-pet';
    expect(go(base, to('cu-la-ban')).duel.phase).toBe('chon-pet');
    const r = go(patch(base, { hp: { 'oc-bac-thang': 0 } }), to('cu-la-ban'));
    expect(r.duel.phase).toBe('thua');
    expect(kinds(r.events)).not.toContain('dich-danh');
  });
  it('đòn cả hàng chạm pet trên ghế nhưng không hạ gục', () => {
    const s = patch(begin('hang-me-re', TEAM()), { intentId: 'quet-re', hp: { 'cu-la-ban': 1 } });
    const r = go(s, ATK);
    const splash = Math.floor((d.intents['quet-re']!.power * DUEL_RULES.benchSplashPct['ca-hang']) / 100);
    expect(r.events.filter((e) => e.kind === 'cham-ghe')).toEqual([
      expect.objectContaining({ uid: 'oc-bac-thang', damage: splash }),
    ]);
    expect(r.duel.fighters['cu-la-ban']!.hp).toBe(1);
  });
});

describe('giáp, choáng, giai đoạn hai', () => {
  it('đòn khắc hệ phá giáp: địch choáng lượt sau và nhận ×150 trong 2 lượt', () => {
    let s = patch(begin('hang-me-re', TEAM()), { foe: { armor: 1 } });
    let r = go(s, ATK);
    expect(kinds(r.events)).toEqual(expect.arrayContaining(['mat-giap', 'vo-giap']));
    expect(r.duel.foes[0]).toMatchObject({ intentId: 'choang', exposedPct: 150, exposedTurns: 2 });
    r = go(r.duel, GUARD);
    expect(kinds(r.events)).toContain('dich-choang');
    expect(r.duel.foes[0]).toMatchObject({ exposedPct: 150, exposedTurns: 1 });
    expect(go(r.duel, GUARD).duel.foes[0]!.exposedPct).toBe(100);
  });
  it('HP ≤ 50% đổi giai đoạn một lần: giáp đầy lại, chu kỳ mới, không choáng dù vỡ giáp cùng lượt', () => {
    const max = begin('hang-me-re', TEAM()).foes[0]!.maxHp;
    const s = patch(begin('hang-me-re', TEAM()), { foe: { armor: 1, hp: max / 2 + 1 } });
    const r = go(s, ATK);
    expect(r.duel.foes[0]).toMatchObject({ phase: 2, armor: 2, loopIndex: 0, intentId: 'quet-re', exposedPct: 150 });
    expect(kinds(go(r.duel, ATK).events)).not.toContain('doi-giai-doan');
  });
});

describe('cân bằng với dữ liệu hiện có (chơi tính trước / chỉ bấm đánh)', () => {
  const early = [pet('nam-o'), pet('bo-den')];
  it.each([
    ['gap-nam-o', [pet('bo-den')]], ['gap-oc', early], ['gap-cu-la-ban', early],
    ['hang-cua-re', TEAM()], ['hang-loi-gai', TEAM()], ['hang-hanh-lang', TEAM()],
  ])('%s thắng được, không quá 20 lượt', (id, team) => {
    for (const policy of [thinker, masher]) {
      const r = run(id, team, policy);
      expect(r.win).toBe(true);
      expect(r.turns).toBeLessThanOrEqual(20);
    }
  });
  // HP boss trong dữ liệu (250) đặt cho ba pet cùng đánh; `foeHpPct.boss` hạ xuống cho 1v1 (T-159).
  it('boss Mẹ Rễ Ngược thắng được sau 10–20 lượt', () => {
    expect(begin('hang-me-re', TEAM()).foes[0]!.maxHp).toBe(Math.floor((250 * DUEL_RULES.foeHpPct.boss) / 100));
    for (const policy of [thinker, masher]) {
      const r = run('hang-me-re', TEAM(), policy);
      expect(r.win).toBe(true);
      expect(r.turns).toBeGreaterThanOrEqual(10);
      expect(r.turns).toBeLessThanOrEqual(20);
    }
  });
});
