import { describe, expect, it } from 'vitest';
import { GAME_DATA } from '../../src/core/data/game-data';
import { applyCommand } from '../../src/core/state/apply';
import { createInitialState } from '../../src/core/state/initial';
import { traceView } from '../../src/core/state/trace-view';
import type { GameCommand, GameState } from '../../src/core/state/types';
import { ctx as defaultCtx, kinds, ok, playOut, reason, run, stateWith, loan } from '../helpers/t039';
import { afterTaming } from '../helpers/t057';
import { CLUE_1, CLUE_2, CountingRng, EASY, HARD, MO_RNG, RO_RNG, atStation, cx, rngFor, traceOf } from '../helpers/t078';

const roll: GameCommand = { kind: 'RollTrace' };
const clue = (clueId: string): GameCommand => ({ kind: 'InspectTraceClue', clueId });
const start: GameCommand = { kind: 'StartEncounter', encounterId: 'gap-cu-la-ban' };
const toForest = (s: GameState) => ok(s, { kind: 'UseGate', gateId: 'cong-loi-re' }).state;
const toStation = (s: GameState) => ok(s, { kind: 'UseGate', gateId: 'cong-tram' }).state;

describe('T-078 vé Dò Vết: Diệp trao một lần cùng lần nâng cấp đầu', () => {
  it('UpgradePet đầu tiên cộng 1 vé, ghi RewardId và phát reward-claimed trong cùng kết quả', () => {
    let s = afterTaming();
    s = ok(s, { kind: 'TalkToNpc', npcId: 'diep' }).state;
    s = ok(s, { kind: 'FeedPet', uid: 'pet:gap-nam-o' }).state;
    expect(s.persistent.inventory['ve-do-vet']).toBe(0);
    const r = ok(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' });
    expect(r.state.persistent.inventory['ve-do-vet']).toBe(1);
    expect(r.state.persistent.claimedRewardIds).toContain('nang-cap-dau-ve-do-vet');
    expect(kinds(r.events)).toEqual(['pet-upgraded', 'reward-claimed']);
    expect(r.events[1]).toMatchObject({ rewardId: 'nang-cap-dau-ve-do-vet', itemId: 've-do-vet', amount: 1 });
    expect(r.persist).toBe(true);
    // Nói chuyện với Diệp sau đó không bù thêm.
    const t = ok(r.state, { kind: 'TalkToNpc', npcId: 'diep' });
    expect(t.state.persistent.inventory['ve-do-vet']).toBe(1);
  });

  it('RewardId đã nhận thì lần nâng cấp đầu không trao lại', () => {
    let s = ok(afterTaming(), { kind: 'TalkToNpc', npcId: 'diep' }).state;
    s = ok(s, { kind: 'FeedPet', uid: 'pet:gap-nam-o' }).state;
    s = { ...s, persistent: { ...s.persistent, claimedRewardIds: [...s.persistent.claimedRewardIds, 'nang-cap-dau-ve-do-vet'] } };
    const r = ok(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' });
    expect(r.state.persistent.inventory['ve-do-vet']).toBe(0);
    expect(kinds(r.events)).toEqual(['pet-upgraded']);
  });

  it('bản lưu cũ đã nâng cấp mà chưa nhận vé: gặp Diệp bù đúng một lần', () => {
    const s = afterTaming();
    const old: GameState = { ...s, persistent: { ...s.persistent, flags: [...s.persistent.flags, 'da-nang-cap-dau'] } };
    const a = ok(old, { kind: 'TalkToNpc', npcId: 'diep' });
    expect(a.state.persistent.inventory['ve-do-vet']).toBe(1);
    expect(a.persist).toBe(true);
    expect(kinds(a.events)).toContain('reward-claimed');
    const b = ok(a.state, { kind: 'TalkToNpc', npcId: 'diep' });
    expect(b.state.persistent.inventory['ve-do-vet']).toBe(1);
    expect(kinds(b.events)).not.toContain('reward-claimed');
  });
});

describe('T-078 RollTrace: hai nhánh theo rng.int(100) < 70', () => {
  it.each([[0, 'mo'], [MO_RNG, 'mo'], [RO_RNG, 'ro'], [99, 'ro']] as const)('rng.int = %i → dấu %s', (n, quality) => {
    const r = ok(atStation(1), roll, cx(EASY, n));
    const t = traceOf(r.state)!;
    expect(t.quality).toBe(quality);
    expect(t).toMatchObject({ id: 'san-cu-la-ban', speciesId: 'cu-la-ban', encounterId: 'gap-cu-la-ban', inspectedIds: [] });
    expect(t.status).toBe(quality === 'mo' ? 'dang-theo' : 'mo-diem-gap');
    expect(t.clueIds).toEqual(quality === 'mo' ? [CLUE_1, CLUE_2] : []);
  });

  it('trừ vé và ghi dấu vết trong cùng một kết quả persist', () => {
    const r = ok(atStation(1), roll, cx(EASY, MO_RNG));
    expect(r.persist).toBe(true);
    expect(r.state.persistent.inventory['ve-do-vet']).toBe(0);
    expect(r.state.persistent.traces).toHaveLength(1);
    expect(r.events).toEqual([{ kind: 'trace-rolled', trace: r.state.persistent.traces[0], ticketsLeft: 0 }]);
  });

  it('dữ liệu thật: vé đầu nhắm Cú La Bàn', () => {
    const r = ok(atStation(1), roll, { rng: rngFor(MO_RNG) });
    expect(traceOf(r.state)).toMatchObject({ speciesId: 'cu-la-ban', encounterId: 'gap-cu-la-ban', quality: 'mo' });
    expect(GAME_DATA.hunts['san-cu-la-ban']!.clues.map((c) => c.id)).toEqual([CLUE_1, CLUE_2]);
  });

  it('chỉ gọi rng một lần khi thành công, không gọi khi bị từ chối', () => {
    const counting = new CountingRng(rngFor(MO_RNG));
    const c = { rng: counting, data: EASY };
    const r = ok(atStation(1), roll, c);
    expect(counting.calls).toBe(1);
    for (const bad of [atStation(0), r.state, toForest(atStation(1))]) {
      expect(run(bad, roll, c).ok).toBe(false);
    }
    expect(counting.calls).toBe(1);
  });

  it('từ chối: hết vé, chưa chọn hero, sai chỗ, đang trong trận, đang chờ thuần hóa', () => {
    expect(reason(atStation(0), roll)).toMatch(/vé/i);
    expect(reason({ ...atStation(1), persistent: { ...atStation(1).persistent, hero: null } }, roll)).toMatch(/Nhà Chinh Phục/);
    expect(reason(toForest(atStation(1)), roll)).toMatch(/Đài Dò Vết/);
    const inPending = { ...atStation(1), persistent: { ...atStation(1).persistent, pendingTaming: { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 } } };
    expect(reason(inPending, roll)).toMatch(/thuần hóa/);
    const inBattle = ok(stateWith([loan()], { flags: ['nhan-bo-den'] }), { kind: 'StartEncounter', encounterId: 'gap-nam-o' }).state;
    expect(reason({ ...inBattle, persistent: { ...inBattle.persistent, regionId: 'tram-giao-gioi' } }, roll)).toMatch(/trận/);
  });

  it('đã có dấu vết Cú chưa xong thì không quay trùng, vé giữ nguyên', () => {
    const rolled = ok(atStation(2), roll, cx(EASY, MO_RNG)).state;
    expect(rolled.persistent.inventory['ve-do-vet']).toBe(1);
    expect(reason(rolled, roll)).toMatch(/đang theo/);
    const again = run(rolled, roll, cx(EASY, RO_RNG));
    expect(again.ok).toBe(false);
    expect(rolled.persistent.inventory['ve-do-vet']).toBe(1);
    expect(rolled.persistent.traces).toHaveLength(1);
  });

  it('quay đôi cùng lúc: kết quả đầu thắng, lệnh sau thấy dấu vết đã có và bị từ chối', () => {
    const s = atStation(1);
    const first = ok(s, roll, cx(EASY, MO_RNG));
    const second = run(first.state, roll, cx(EASY, MO_RNG));
    expect(second.ok).toBe(false);
    expect(first.state.persistent.inventory['ve-do-vet']).toBe(0);
  });
});

describe('T-078 InspectTraceClue', () => {
  const rolledMo = () => toForest(ok(atStation(1), roll, cx(EASY, MO_RNG)).state);

  it('mỗi manh mối một lần; đủ hai thì mo-diem-gap', () => {
    const a = ok(rolledMo(), clue(CLUE_1), cx(EASY));
    expect(a.persist).toBe(true);
    expect(traceOf(a.state)).toMatchObject({ inspectedIds: [CLUE_1], status: 'dang-theo' });
    expect(a.events).toEqual([{ kind: 'trace-clue-inspected', traceId: 'san-cu-la-ban', clueId: CLUE_1, fresh: true, inspected: 1, total: 2, status: 'dang-theo' }]);
    const again = ok(a.state, clue(CLUE_1), cx(EASY));
    expect(again.persist).toBe(false);
    expect(again.state).toEqual(a.state);
    expect(again.events[0]).toMatchObject({ fresh: false, inspected: 1 });
    const b = ok(a.state, clue(CLUE_2), cx(EASY));
    expect(traceOf(b.state)).toMatchObject({ inspectedIds: [CLUE_1, CLUE_2], status: 'mo-diem-gap' });
  });

  it('thứ tự xem tùy ý', () => {
    const a = ok(ok(rolledMo(), clue(CLUE_2), cx(EASY)).state, clue(CLUE_1), cx(EASY));
    expect(traceOf(a.state)!.status).toBe('mo-diem-gap');
  });

  it('từ chối: sai vùng, manh mối lạ, chưa có dấu vết, dấu rõ, không có hero, trong trận', () => {
    const atStationMo = ok(atStation(1), roll, cx(EASY, MO_RNG)).state;
    expect(run(atStationMo, clue(CLUE_1), cx(EASY)).ok).toBe(false);
    for (const id of ['khong-co', 'constructor', '__proto__', 'rain-trail-01']) {
      expect(run(rolledMo(), clue(id), cx(EASY)).ok, id).toBe(false);
    }
    expect(run(toForest(atStation(1)), clue(CLUE_1), cx(EASY)).ok).toBe(false);
    const ro = toForest(ok(atStation(1), roll, cx(EASY, RO_RNG)).state);
    expect(run(ro, clue(CLUE_1), cx(EASY)).ok).toBe(false);
    const noHero = rolledMo();
    expect(run({ ...noHero, persistent: { ...noHero.persistent, hero: null } }, clue(CLUE_1), cx(EASY)).ok).toBe(false);
    expect(run({ ...noHero, session: { ...noHero.session, battle: {} as never } }, clue(CLUE_1), cx(EASY)).ok).toBe(false);
  });

  it('manh mối không thuộc cuộc săn trong dữ liệu (dấu vết trỏ cuộc săn đã bị xóa) bị từ chối', () => {
    expect(run(rolledMo(), clue(CLUE_1), { rng: rngFor(0), data: { ...EASY, hunts: {} } }).ok).toBe(false);
  });
});

describe('T-078 StartEncounter Cú cần dấu vết mo-diem-gap', () => {
  it('chưa có dấu vết: từ chối, nhắc dò vết', () => {
    const s = toForest(atStation(1));
    const r = run(s, start, cx(EASY));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(/dò vết/i);
  });

  it('luồng mờ: quay → xem hai manh mối → mới vào được trận', () => {
    let s = toForest(ok(atStation(1), roll, cx(EASY, MO_RNG)).state);
    const r1 = run(s, start, cx(EASY));
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.reason).toMatch(/manh mối/);
    s = ok(s, clue(CLUE_1), cx(EASY)).state;
    expect(run(s, start, cx(EASY)).ok).toBe(false);
    s = ok(s, clue(CLUE_2), cx(EASY)).state;
    expect(ok(s, start, cx(EASY)).state.session.battle?.encounterId).toBe('gap-cu-la-ban');
  });

  it('luồng rõ: quay xong vào trận ngay', () => {
    const s = toForest(ok(atStation(1), roll, cx(EASY, RO_RNG)).state);
    expect(ok(s, start, cx(EASY)).state.session.battle?.encounterId).toBe('gap-cu-la-ban');
  });

  it('vẫn giữ các điều kiện cũ: vật neo thật phải có (dữ liệu thật đặt Cú ở Bãi Đá Chỉ Phương)', () => {
    const s = toForest(ok(atStation(1), roll, cx(EASY, RO_RNG)).state);
    expect(run(s, start, { rng: rngFor(0) }).ok).toBe(false); // GAME_DATA: Cú ở Bãi Đá, state đang ở Lối Rễ
    const flagged = { ...s, persistent: { ...s.persistent, flags: [...s.persistent.flags, 'tamed:gap-cu-la-ban'] } };
    expect(run(flagged, start, cx(EASY)).ok).toBe(false);
  });

  it('thua trận trước Cú: về Trạm, dấu vết giữ nguyên, vào lại được', () => {
    const base = toForest(ok(atStation(1), roll, cx(EASY, MO_RNG)).state);
    let s = ok(ok(base, clue(CLUE_1), cx(HARD)).state, clue(CLUE_2), cx(HARD)).state;
    // Đội một pet 1 HP: chắc chắn thua.
    const weak = s.persistent.pets.map((p, i) => (i === 0 ? { ...p, hp: 1 } : p));
    s = { ...s, persistent: { ...s.persistent, pets: weak, party: [weak[0]!.uid, null, null] } };
    const before = traceOf(s)!;
    const fought = playOut(ok(s, start, cx(HARD)).state, 30, cx(HARD));
    expect(fought.state.persistent.regionId).toBe('tram-giao-gioi');
    expect(fought.state.session.battle).toBeNull();
    expect(traceOf(fought.state)).toEqual(before);
    expect(fought.state.persistent.inventory['ve-do-vet']).toBe(0);
    expect(fought.state.persistent.traces).toHaveLength(1);
    // Vào lại: dấu vết vẫn mở điểm gặp.
    expect(run(toForest(fought.state), start, cx(HARD)).ok).toBe(true);
  });
});

describe('T-078 thuần hóa Cú hoàn thành dấu vết', () => {
  const winTo = (quality: number) => {
    const s = toForest(ok(atStation(1), roll, cx(EASY, quality)).state);
    const ready = quality === RO_RNG ? s : ok(ok(s, clue(CLUE_1), cx(EASY)).state, clue(CLUE_2), cx(EASY)).state;
    return playOut(ok(ready, start, cx(EASY)).state, 30, cx(EASY)).state;
  };

  it.each([[MO_RNG], [RO_RNG]])('thắng rồi thuần hóa (rng %i): trace xong, cờ tamed, traceView hoàn thành', (n) => {
    const won = winTo(n);
    expect(won.persistent.pendingTaming?.encounterId).toBe('gap-cu-la-ban');
    expect(traceOf(won)!.status).toBe('mo-diem-gap'); // thắng chưa đủ: phải thuần hóa
    expect(traceView(won, EASY).button).toBe('xem-dau');
    const tamed = ok(won, { kind: 'ChooseTamingAction', actionId: 'doi-manh-quang' }, cx(EASY));
    expect(traceOf(tamed.state)!.status).toBe('xong');
    expect(tamed.state.persistent.flags).toContain('tamed:gap-cu-la-ban');
    expect(tamed.state.persistent.pets.some((p) => p.uid === 'pet:gap-cu-la-ban')).toBe(true);
    expect(tamed.events.map((e) => e.kind)).toEqual(['pet-tamed', 'trace-completed']);
    const v = traceView(tamed.state, EASY);
    expect(v.button).toBe('hoan-thanh');
    expect(v.current).toBeNull();
    expect(v.target).toBeNull();
    expect(v.history).toMatchObject([{ id: 'san-cu-la-ban', quality: n === MO_RNG ? 'mo' : 'ro', status: 'xong', speciesName: 'Cú La Bàn' }]);
    // Đã thuần hóa: không quay thêm, không đánh lại.
    expect(run(toStation(tamed.state), roll, cx(EASY)).ok).toBe(false);
    expect(run(tamed.state, start, cx(EASY)).ok).toBe(false);
  });

  it('thuần hóa sai hoặc rời màn: dấu vết vẫn mo-diem-gap, đánh lại được', () => {
    const won = winTo(RO_RNG);
    const wrong = ok(won, { kind: 'ChooseTamingAction', actionId: 'thoi-nhe-long' }, cx(EASY));
    expect(traceOf(wrong.state)!.status).toBe('mo-diem-gap');
    const left = ok(wrong.state, { kind: 'LeaveTaming' }, cx(EASY));
    expect(traceOf(left.state)!.status).toBe('mo-diem-gap');
    expect(run(left.state, start, cx(EASY)).ok).toBe(true);
  });
});

describe('T-078 traceView', () => {
  it('trạng thái nút và dữ liệu theo từng bước', () => {
    const fresh = traceView(createInitialState());
    expect(fresh).toMatchObject({ tickets: 0, ticketCost: 1, odds: { mo: 70, ro: 30 }, button: 'het-ve', current: null, history: [] });
    expect(fresh.target).toEqual({ speciesId: 'cu-la-ban', speciesName: 'Cú La Bàn' });

    const s0 = atStation(1);
    expect(traceView(s0)).toMatchObject({ tickets: 1, button: 'do-vet' });

    const mo = ok(s0, roll, cx(EASY, MO_RNG)).state;
    expect(traceView(mo, EASY)).toMatchObject({
      tickets: 0, button: 'xem-dau',
      current: { quality: 'mo', status: 'dang-theo', inspected: 0, total: 2, clues: [{ id: CLUE_1, inspected: false }, { id: CLUE_2, inspected: false }] },
    });
    const one = ok(toForest(mo), clue(CLUE_2), cx(EASY)).state;
    expect(traceView(one, EASY).current).toMatchObject({ inspected: 1, total: 2, clues: [{ id: CLUE_1, inspected: false }, { id: CLUE_2, inspected: true }] });

    const ro = ok(s0, roll, cx(EASY, RO_RNG)).state;
    expect(traceView(ro, EASY)).toMatchObject({ button: 'xem-dau', current: { quality: 'ro', status: 'mo-diem-gap', inspected: 0, total: 0 } });
  });

  it('chịu được vé âm hoặc không phải số trong state (không ném lỗi)', () => {
    const s = atStation(1);
    for (const bad of [-3, Number.NaN, 2.7]) {
      const v = traceView({ ...s, persistent: { ...s.persistent, inventory: { ...s.persistent.inventory, 've-do-vet': bad } } });
      expect(Number.isInteger(v.tickets)).toBe(true);
      expect(v.tickets).toBeGreaterThanOrEqual(0);
    }
  });
});

describe('T-078 không đột biến state và dùng ctx.rng', () => {
  it('applyCommand RollTrace với state đóng băng sâu không ném lỗi', () => {
    expect(() => applyCommand(Object.freeze(atStation(1)), roll, { ...defaultCtx, data: EASY })).not.toThrow();
  });
});
