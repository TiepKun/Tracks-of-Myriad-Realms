import { describe, expect, it } from 'vitest';
import { SPECIES } from '../../src/core/data/species';
import { REGIONS } from '../../src/core/data/regions';
import { KNOWN_FLAGS } from '../../src/core/data/flags';
import { speciesHpTable } from '../../src/core/data/species';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import { validateRegions } from '../../src/core/world/validate';
import type { GameState, PetInstance } from '../../src/core/state/types';
import { loan, ok, reason, run, stateWith } from '../helpers/t039';

const cu = (over: Partial<PetInstance> = {}): PetInstance => ({
  uid: 'pet:gap-cu-la-ban', speciesId: 'cu-la-ban', level: 1, hp: 36, bond: 0, isLoan: false, ...over,
});
const FLAGS = ['nhan-bo-den', 'tamed:gap-cu-la-ban', 'd03-ve-tram', 'mo-luong-mua'];
const cmd = { kind: 'UseFieldAbility', obstacleId: 'dai-quan-sat' } as const;
const ready = (over: Partial<GameState['persistent']> = {}): GameState =>
  stateWith([cu()], { regionId: 'bai-da-chi-phuong', flags: FLAGS, followerUid: 'pet:gap-cu-la-ban', followerVisible: true, ...over });

describe('T-081 Chỉ Cổng ở Đài Quan Sát', () => {
  it('dữ liệu: Đài có abilityId chi-cong, cờ đã đăng ký, vùng hợp lệ, Cú Lv. 1 HP 36', () => {
    expect(REGIONS['bai-da-chi-phuong']!.interactables.find((i) => i.id === 'dai-quan-sat')).toMatchObject({ kind: 'observatory', abilityId: 'chi-cong' });
    expect(KNOWN_FLAGS).toContain('chi-cong-xong');
    expect(validateRegions(REGIONS)).toEqual([]);
    expect(SPECIES['cu-la-ban']!.hpByLevel[0]).toBe(36);
  });
  it('thành công: cờ chi-cong-xong, sự kiện, persist', () => {
    const r = ok(ready(), cmd);
    expect(r.persist).toBe(true);
    expect(r.state.persistent.flags).toContain('chi-cong-xong');
    expect(r.events).toEqual([{ kind: 'field-ability-used', obstacleId: 'dai-quan-sat', abilityId: 'chi-cong', flag: 'chi-cong-xong' }]);
  });
  it('đã có cờ: ok, không persist, không lặp', () => {
    const s = ok(ready(), cmd).state;
    const r2 = ok(s, cmd);
    expect(r2.persist).toBe(false);
    expect(r2.events).toEqual([]);
    expect(r2.state.persistent.flags.filter((f) => f === 'chi-cong-xong')).toHaveLength(1);
  });
  it('từ chối: chưa có Cú, Cú chưa đi theo, ẩn, sai pet, đúng thông điệp', () => {
    expect(reason(stateWith([loan()], { regionId: 'bai-da-chi-phuong', flags: FLAGS }), cmd)).toBe('Cần Cú La Bàn đi theo để chỉ cổng.');
    expect(reason(ready({ followerUid: null, followerVisible: false }), cmd)).toBe('Cần Cú La Bàn đi theo để chỉ cổng.');
    expect(reason(ready({ followerVisible: false }), cmd)).toBe('Cần Cú La Bàn đi theo để chỉ cổng.');
    const bo = stateWith([cu(), loan()], { regionId: 'bai-da-chi-phuong', flags: FLAGS, followerUid: 'loan:bo-den-1', followerVisible: true });
    expect(reason(bo, cmd)).toBe('Cần Cú La Bàn đi theo để chỉ cổng.');
  });
  it('từ chối: vùng khác, đang chờ thuần hóa, vật không phải Đài', () => {
    reason(ready({ regionId: 'loi-re' }), cmd);
    reason(ready({ pendingTaming: { encounterId: 'gap-cu-la-ban', speciesId: 'cu-la-ban', wrongTries: 0 } }), cmd);
    reason(ready(), { kind: 'UseFieldAbility', obstacleId: 'gap-cu-la-ban' });
  });
  it('tất định, không đột biến đầu vào', () => {
    expect(run(ready(), cmd)).toEqual(run(ready(), cmd));
  });
  it('round-trip save giữ cờ', () => {
    const s = ok(ready(), cmd).state;
    const m = migrate(JSON.parse(serialize(toSave(s, '2026-12-12T00:00:00.000Z'))));
    if (!m.ok) throw new Error(m.reason);
    const v = validateSave(m.save, { species: speciesHpTable() });
    expect(v.repaired).toEqual([]);
    expect(fromSave(v.save).flags).toContain('chi-cong-xong');
  });
});
