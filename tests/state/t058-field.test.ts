import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import type { GameState, PetInstance } from '../../src/core/state/types';
import { loan, ok, reason, run, stateWith } from '../helpers/t039';

const nam = (over: Partial<PetInstance> = {}): PetInstance => ({
  uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false, ...over,
});
const FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram'];
const cmd = { kind: 'UseFieldAbility', obstacleId: 'ria-luong-mua' } as const;
const ready = (over: Partial<GameState['persistent']> = {}): GameState =>
  stateWith([nam()], { flags: FLAGS, followerUid: 'pet:gap-nam-o', followerVisible: true, ...over });

describe('T-058 UseFieldAbility', () => {
  it('thành công: đặt cờ mo-luong-mua, sự kiện, persist', () => {
    const r = ok(ready(), cmd);
    expect(r.persist).toBe(true);
    expect(r.state.persistent.flags).toContain('mo-luong-mua');
    expect(r.events).toEqual([{ kind: 'field-ability-used', obstacleId: 'ria-luong-mua', abilityId: 'che-mua', flag: 'mo-luong-mua' }]);
  });
  it('đã có cờ: ok, không persist, không lặp cờ hay sự kiện', () => {
    const s = ok(ready(), cmd).state;
    const r2 = ok(s, cmd);
    expect(r2.persist).toBe(false);
    expect(r2.events).toEqual([]);
    expect(r2.state.persistent.flags.filter((f) => f === 'mo-luong-mua')).toHaveLength(1);
  });
  it('từ chối: chưa D03, chưa đi theo, ẩn, sai pet, ID sai, vùng khác', () => {
    expect(reason(ready({ flags: ['nhan-bo-den', 'tamed:gap-nam-o'] }), cmd)).toContain('Diệp');
    expect(reason(ready({ followerUid: null, followerVisible: false }), cmd)).toBe('Cần Nấm Ô đi theo để che mưa.');
    expect(reason(ready({ followerVisible: false }), cmd)).toBe('Cần Nấm Ô đi theo để che mưa.');
    const bo = stateWith([nam(), loan()], { flags: FLAGS, followerUid: 'loan:bo-den-1', followerVisible: true });
    expect(reason(bo, cmd)).toContain('Nấm Ô');
    reason(ready(), { kind: 'UseFieldAbility', obstacleId: 'constructor' });
    reason(ready(), { kind: 'UseFieldAbility', obstacleId: 'gap-nam-o' });
    reason(ready({ regionId: 'tram-giao-gioi' }), cmd);
  });
  it('từ chối khi đang chờ thuần hóa', () => {
    const s = ready({ pendingTaming: { encounterId: 'gap-nam-o', speciesId: 'nam-o', wrongTries: 0 } });
    reason(s, cmd);
  });
  it('không đột biến đầu vào (run đóng băng sâu) và tất định', () => {
    const a = run(ready(), cmd);
    const b = run(ready(), cmd);
    expect(a).toEqual(b);
  });
  it('round-trip save giữ cờ', () => {
    const s = ok(ready(), cmd).state;
    const m = migrate(JSON.parse(serialize(toSave(s, '2026-12-11T00:00:00.000Z'))));
    if (!m.ok) throw new Error(m.reason);
    const v = validateSave(m.save, { species: speciesHpTable() });
    expect(v.repaired).toEqual([]);
    expect(fromSave(v.save)).toEqual(s.persistent);
    expect(fromSave(v.save).flags).toContain('mo-luong-mua');
  });
});
