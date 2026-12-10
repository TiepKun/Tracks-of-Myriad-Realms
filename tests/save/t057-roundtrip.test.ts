import { describe, expect, it } from 'vitest';
import { speciesHpTable } from '../../src/core/data/species';
import { migrate } from '../../src/core/save/migrate';
import { fromSave, serialize, toSave } from '../../src/core/save/serialize';
import { validateSave } from '../../src/core/save/validate';
import type { GameCommand, GameState } from '../../src/core/state/types';
import { createInitialState } from '../../src/core/state/initial';
import { ok } from '../helpers/t039';
import { afterTaming } from '../helpers/t057';

const ctx = { species: speciesHpTable() };
function rt(state: GameState, label: string) {
  const m = migrate(JSON.parse(serialize(toSave(state, '2026-12-11T00:00:00.000Z'))));
  if (!m.ok) throw new Error(m.reason);
  const v = validateSave(m.save, ctx);
  expect(v.repaired, label).toEqual([]);
  expect(fromSave(v.save), label).toEqual(state.persistent);
  const v2 = validateSave(v.save, ctx);
  expect(v2.repaired, label).toEqual([]);
}

describe('T-057 round-trip save theo từng bước D03', () => {
  it('mỗi lệnh xong đều lưu và nạp sạch', () => {
    let s = afterTaming();
    rt(s, 'sau thuần hóa');
    const steps: GameCommand[] = [
      { kind: 'TalkToNpc', npcId: 'diep' },
      { kind: 'FeedPet', uid: 'pet:gap-nam-o' },
      { kind: 'UpgradePet', uid: 'pet:gap-nam-o' },
      { kind: 'SetFollower', uid: 'pet:gap-nam-o' },
      { kind: 'ToggleFollower' },
      { kind: 'ToggleFollower' },
      { kind: 'TalkToNpc', npcId: 'diep' },
      { kind: 'HealParty' },
      { kind: 'SetParty', slots: ['pet:gap-nam-o', 'loan:bo-den-1', 'loan:bo-den-2'] },
    ];
    for (const c of steps) {
      s = ok(s, c).state;
      rt(s, c.kind);
    }
    expect(s.persistent.party).toEqual(['pet:gap-nam-o', 'loan:bo-den-1', 'loan:bo-den-2']);
  });

  it('follower không phải pet sở hữu và party trỏ uid lạ được sửa một lần rồi sạch', () => {
    const s = afterTaming();
    const bad = toSave({
      ...s,
      persistent: { ...s.persistent, followerUid: 'loan:bo-den-1', followerVisible: true, party: ['ghost', 'pet:gap-nam-o', null] },
    }, '2026-12-11T00:00:00.000Z');
    const v = validateSave(JSON.parse(JSON.stringify(bad)), ctx);
    expect(v.repaired.length).toBeGreaterThan(0);
    expect(v.save.followerUid).toBeNull();
    expect(v.save.followerVisible).toBe(false);
    expect(v.save.party).toEqual([null, 'pet:gap-nam-o', null]);
    expect(validateSave(v.save, ctx).repaired).toEqual([]);
    expect(createInitialState().persistent.followerUid).toBeNull();
  });
});
