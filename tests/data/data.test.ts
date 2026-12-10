import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { INTENTS } from '../../src/core/data/intents';
import { SKILLS } from '../../src/core/data/skills';
import { SPECIES, speciesHpTable } from '../../src/core/data/species';
import { validateData } from '../../src/core/data/validate-data';

describe('dữ liệu tĩnh', () => {
  it('tham chiếu chéo hợp lệ', () => {
    expect(validateData()).toEqual([]);
  });

  it('kỹ năng khớp GDD', () => {
    expect(SKILLS['tia-den']).toMatchObject({ kind: 'damage', powerByLevel: [10], focusCost: 1 });
    expect(SKILLS['kim-xoay']).toMatchObject({ kind: 'damage', powerByLevel: [12, 15], focusCost: 1 });
    expect(SKILLS['tan-che']).toMatchObject({ kind: 'guard', reductionPctByLevel: [50, 75], focusCost: 1 });
    expect(SKILLS['vo-xoan']).toMatchObject({
      kind: 'guard', reductionPctByLevel: [50, 50], reflectByLevel: [4, 6], focusCost: 1,
    });
  });

  it('ý định khớp GDD', () => {
    const pw = (ids: string[]) => ids.map((i) => [INTENTS[i]!.power, INTENTS[i]!.preferSlot]);
    expect(pw(['xoe-tan', 'hat-bao-tu'])).toEqual([[0, null], [6, 1]]);
    expect(pw(['gom-suc', 'quet-vo', 'huc-vo'])).toEqual([[0, null], [6, 1], [12, 1]]);
    expect(pw(['lang-gio', 'vo-canh', 'gio-quat'])).toEqual([[0, null], [6, 1], [12, 1]]);
    expect(INTENTS['xoe-tan']!.effect).toBe('player-damage-50-next-round');
    expect(INTENTS['huc-vo']!.exposesOnBlocked).toBe(150);
  });

  it('loài khớp GDD', () => {
    const row = (id: string) => {
      const s = SPECIES[id]!;
      return [s.hpByLevel, s.basicPower, s.skillId, s.fieldAbilityId];
    };
    expect(row('nam-o')).toEqual([[30, 36], 6, 'tan-che', 'che-mua']);
    expect(row('oc-bac-thang')).toEqual([[38, 44], 7, 'vo-xoan', 'dung-bac']);
    expect(row('cu-la-ban')).toEqual([[36, 42], 8, 'kim-xoay', 'chi-cong']);
    expect(row('bo-den')).toEqual([[32], 7, 'tia-den', 'soi-dau']);
    expect(SPECIES['nam-o']).toMatchObject({ modelId: 'tam-nam-o', tamingId: 'thuan-nam-o' });
    expect(SPECIES['bo-den']!.tamingId).toBeUndefined();
  });

  it('điểm gặp khớp GDD và BRIEF', () => {
    expect(ENCOUNTERS['gap-nam-o']).toMatchObject({
      speciesId: 'nam-o', regionId: 'loi-re', anchorId: 'gap-nam-o', enemyHp: 30,
      intentLoop: ['xoe-tan', 'hat-bao-tu'], tameable: true,
    });
    expect(ENCOUNTERS['gap-cu-la-ban']).toMatchObject({
      enemyHp: 72, intentLoop: ['lang-gio', 'vo-canh', 'gio-quat'], tameable: true,
    });
    expect(ENCOUNTERS['cu-la-ban-thu']).toBeUndefined(); // T-056: chỉ còn ở tests/fixtures/encounters.ts
    expect(ENCOUNTERS['gap-oc']).toMatchObject({
      speciesId: 'oc-bac-thang', enemyHp: 38, intentLoop: ['gom-suc', 'quet-vo', 'huc-vo'],
    });
  });

  it('speciesHpTable trả hpByLevel mọi loài', () => {
    const t = speciesHpTable();
    expect(Object.keys(t).sort()).toEqual(Object.keys(SPECIES).sort());
    expect(t['oc-bac-thang']!.hpByLevel).toEqual([38, 44]);
  });
});
