import { describe, expect, it } from 'vitest';
import { upgradePreview } from '../../src/core/state/care';
import { GAME_DATA } from '../../src/core/data/game-data';
import type { GameCommand, GameState, PetInstance } from '../../src/core/state/types';
import { loan, ok, playOut, reason, start, stateWith } from '../helpers/t039';
import { afterTaming } from '../helpers/t057';

const nam = (over: Partial<PetInstance> = {}): PetInstance => ({
  uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 1, hp: 20, bond: 0, isLoan: false, ...over,
});

const talk = (s: GameState) => ok(s, { kind: 'TalkToNpc', npcId: 'diep' });

describe('T-057 chăm sóc', () => {
  it('FeedPet: Thân thiết 0 -> 1, trừ 1 Khẩu phần, gửi đôi bị từ chối', () => {
    const s = stateWith([nam()], { inventory: { 'hat-mua': 0, 'khau-phan': 1, 've-do-vet': 0 } });
    const r = ok(s, { kind: 'FeedPet', uid: 'pet:gap-nam-o' });
    expect(r.persist).toBe(true);
    expect(r.state.persistent.pets[0]!.bond).toBe(1);
    expect(r.state.persistent.inventory['khau-phan']).toBe(0);
    reason(r.state, { kind: 'FeedPet', uid: 'pet:gap-nam-o' });
    reason(stateWith([nam()]), { kind: 'FeedPet', uid: 'pet:gap-nam-o' }); // thiếu Khẩu phần
    reason(stateWith([loan()], { inventory: { 'khau-phan': 1 } }), { kind: 'FeedPet', uid: 'loan:bo-den-1' });
    reason(s, { kind: 'FeedPet', uid: 'constructor' });
  });

  it('UpgradePet: HP 20 -> 26, Hạt Mưa 2 -> 0, trần Lv. 2, gửi đôi bị từ chối', () => {
    const s = stateWith([nam({ bond: 1 })], { inventory: { 'hat-mua': 2, 'khau-phan': 0, 've-do-vet': 0 } });
    const pv = upgradePreview(s, 'pet:gap-nam-o', GAME_DATA)!;
    expect(pv).toMatchObject({ canUpgrade: true, hp: { now: 20, after: 26, maxNow: 30, maxAfter: 36 }, missing: [] });
    expect(pv.skill).toMatchObject({ name: 'Tán Che', now: 50, after: 75, unit: '%' });
    const r = ok(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' });
    expect(r.state.persistent.pets[0]).toMatchObject({ level: 2, hp: 26 });
    expect(r.state.persistent.inventory['hat-mua']).toBe(0);
    const ev = r.events[0] as { lines?: string[] };
    expect(ev.lines?.[0]).toContain('giữ tán vững');
    reason(r.state, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' });
  });

  it('UpgradePet: thiếu Thân thiết hoặc Hạt Mưa -> từ chối, preview nêu thiếu gì', () => {
    const s = stateWith([nam()], { inventory: { 'hat-mua': 1, 'khau-phan': 0, 've-do-vet': 0 } });
    expect(upgradePreview(s, 'pet:gap-nam-o', GAME_DATA)!.missing).toHaveLength(2);
    expect(reason(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' })).toContain('thiếu');
    expect(upgradePreview(s, 'nope', GAME_DATA)).toBeNull();
  });

  it('HealParty: chỉ ở Trạm, hồi cả pet mượn', () => {
    const hurt = [loan(1, { hp: 5 }), nam({ hp: 3 })];
    reason(stateWith(hurt), { kind: 'HealParty' }); // Lối Rễ
    const s = stateWith(hurt, { regionId: 'tram-giao-gioi' });
    const r = ok(s, { kind: 'HealParty' });
    expect(r.state.persistent.pets.map((p) => p.hp)).toEqual([32, 30]);
  });

  it('SetParty: kiểm uid, trùng, ít nhất một pet còn HP', () => {
    const s = stateWith([nam(), loan(1)]);
    expect(ok(s, { kind: 'SetParty', slots: ['loan:bo-den-1', null, 'pet:gap-nam-o'] }).state.persistent.party)
      .toEqual(['loan:bo-den-1', null, 'pet:gap-nam-o']);
    reason(s, { kind: 'SetParty', slots: ['x', null, null] });
    reason(s, { kind: 'SetParty', slots: ['pet:gap-nam-o', 'pet:gap-nam-o', null] });
    reason(s, { kind: 'SetParty', slots: [null, null, null] });
    reason(stateWith([nam({ hp: 0 })]), { kind: 'SetParty', slots: ['pet:gap-nam-o', null, null] });
  });

  it('SetFollower/ToggleFollower: chỉ pet sở hữu, toggle cần follower', () => {
    const s = stateWith([nam(), loan(1)]);
    reason(s, { kind: 'SetFollower', uid: 'loan:bo-den-1' });
    reason(s, { kind: 'ToggleFollower' });
    const f = ok(s, { kind: 'SetFollower', uid: 'pet:gap-nam-o' }).state;
    expect(f.persistent).toMatchObject({ followerUid: 'pet:gap-nam-o', followerVisible: true });
    expect(ok(f, { kind: 'ToggleFollower' }).state.persistent.followerVisible).toBe(false);
    expect(ok(f, { kind: 'SetFollower', uid: null }).state.persistent).toMatchObject({ followerUid: null, followerVisible: false });
  });

  it('từ chối khi đang trận hoặc chờ thuần hóa', () => {
    const inBattle = start(stateWith([loan(), nam({ bond: 1, uid: 'pet:test' })], { flags: ['nhan-bo-den'], inventory: { 'hat-mua': 2, 'khau-phan': 1 } }), 'gap-nam-o');
    const cmds: GameCommand[] = [
      { kind: 'FeedPet', uid: 'pet:test' }, { kind: 'UpgradePet', uid: 'pet:test' }, { kind: 'HealParty' },
      { kind: 'SetParty', slots: ['loan:bo-den-1', null, null] }, { kind: 'SetFollower', uid: null }, { kind: 'ToggleFollower' },
    ];
    for (const cmd of cmds) reason(inBattle, cmd);
    const pending = playOut(inBattle).state;
    expect(pending.persistent.pendingTaming).not.toBeNull();
    reason(pending, { kind: 'SetParty', slots: ['loan:bo-den-1', null, null] });
  });
});

describe('T-057 D03 qua Diệp', () => {
  it('luồng đầy đủ: trả Bọ Đèn, Khẩu phần, nuôi, nâng, đi theo, mượn đội', () => {
    let s = afterTaming();
    expect(s.persistent.party).toEqual(['loan:bo-den-1', 'pet:gap-nam-o', null]);
    const hurt = { ...s, persistent: { ...s.persistent, pets: s.persistent.pets.map((p) => ({ ...p, hp: Math.min(p.hp, 10) })) } };
    const r = talk(hurt);
    s = r.state;
    const p = s.persistent;
    expect(p.pets.map((x) => x.uid)).toEqual(['pet:gap-nam-o']);
    expect(p.party).toEqual([null, 'pet:gap-nam-o', null]);
    expect(p.pets[0]!.hp).toBe(30);
    expect(p.inventory['khau-phan']).toBe(1);
    expect(p.flags).toContain('d03-ve-tram');
    expect(p.claimedRewardIds).toContain('d03-khau-phan');
    // Gọi lại không cấp thêm
    const again = ok(s, { kind: 'TalkToNpc', npcId: 'diep' });
    expect(again.persist).toBe(false);
    expect(again.state.persistent.inventory['khau-phan']).toBe(1);
    // Chưa nâng Lv. 2 thì chưa mượn đội
    expect(again.state.persistent.pets).toHaveLength(1);

    s = ok(s, { kind: 'FeedPet', uid: 'pet:gap-nam-o' }).state;
    s = ok(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' }).state;
    expect(s.persistent.pets[0]).toMatchObject({ level: 2, hp: 36, bond: 1 });
    expect(s.persistent.inventory['hat-mua']).toBe(0);
    s = ok(s, { kind: 'SetFollower', uid: 'pet:gap-nam-o' }).state;

    const lend = talk(s);
    expect(lend.persist).toBe(true);
    const q = lend.state.persistent;
    expect(q.party).toEqual(['loan:bo-den-1', 'pet:gap-nam-o', 'loan:bo-den-2']);
    expect(q.flags).toContain('muon-doi-san');
    expect(q.followerUid).toBe('pet:gap-nam-o');
    const dup = talk(lend.state);
    expect(dup.persist).toBe(false);
    expect(dup.state.persistent.pets).toHaveLength(3);
  });

  it('Nấm Ô vào ô trái nếu đội trống sau khi trả pet mượn', () => {
    const s0 = afterTaming();
    const s = { ...s0, persistent: { ...s0.persistent, party: ['loan:bo-den-1', null, null] as GameState['persistent']['party'] } };
    expect(talk(s).state.persistent.party).toEqual(['pet:gap-nam-o', null, null]);
  });

  it('đội đầy: không mượn, không đặt cờ; có chỗ thì mượn vừa đủ', () => {
    let s = talk(afterTaming()).state;
    s = ok(s, { kind: 'FeedPet', uid: 'pet:gap-nam-o' }).state;
    s = ok(s, { kind: 'UpgradePet', uid: 'pet:gap-nam-o' }).state;
    const extra = nam({ uid: 'pet:khac', speciesId: 'oc-bac-thang', hp: 38 });
    const extra2 = nam({ uid: 'pet:khac-2', speciesId: 'oc-bac-thang', hp: 38 });
    const full = { ...s, persistent: { ...s.persistent, pets: [...s.persistent.pets, extra, extra2], party: ['pet:khac', 'pet:gap-nam-o', 'pet:khac-2'] as GameState['persistent']['party'] } };
    // ba ô đều có pet -> không còn chỗ
    const r = talk(full);
    expect(r.persist).toBe(false);
    expect(r.state.persistent.flags).not.toContain('muon-doi-san');
    const one = { ...s, persistent: { ...s.persistent, pets: [...s.persistent.pets, extra], party: ['pet:khac', 'pet:gap-nam-o', null] as GameState['persistent']['party'] } };
    expect(talk(one).state.persistent.party).toEqual(['pet:khac', 'pet:gap-nam-o', 'loan:bo-den-1']);
  });

  it('Diệp từ chối khi đang chờ thuần hóa (không D03 sớm)', () => {
    const s0 = stateWith([loan()], { flags: ['nhan-bo-den'], regionId: 'tram-giao-gioi' });
    const pending = playOut(start({ ...s0, persistent: { ...s0.persistent, regionId: 'loi-re' } }, 'gap-nam-o')).state;
    reason({ ...pending, persistent: { ...pending.persistent, regionId: 'tram-giao-gioi' } }, { kind: 'TalkToNpc', npcId: 'diep' });
  });
});
