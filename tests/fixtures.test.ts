import { beforeEach, describe, expect, it } from 'vitest';
import { CU_LA_BAN_INTENT_LOOP, INTENTS, SKILLS, SPECIES } from './fixtures/species';
import { fixedRng, makePet, resetPetUids } from './helpers';

describe('fixture khớp bảng GDD', () => {
  it('Nấm Ô', () => {
    const s = SPECIES['nam-o']!;
    expect(s.hpByLevel).toEqual([30, 36]);
    expect(s.basicPower).toBe(6);
    expect(SKILLS[s.skillId!]!.reductionPctByLevel).toEqual([50, 75]);
  });
  it('Bọ Đèn', () => {
    const s = SPECIES['bo-den']!;
    expect(s.hpByLevel).toEqual([32]);
    expect(s.basicPower).toBe(7);
    expect(SKILLS[s.skillId!]!.powerByLevel).toEqual([10]);
  });
  it('Cú La Bàn và vòng ý định', () => {
    const s = SPECIES['cu-la-ban']!;
    expect(s.hpByLevel).toEqual([36, 42]);
    expect(s.basicPower).toBe(8);
    expect(SKILLS[s.skillId!]!.powerByLevel).toEqual([12, 15]);
    const loop = CU_LA_BAN_INTENT_LOOP.map((id) => INTENTS[id]!);
    expect(loop.map((i) => i.power)).toEqual([0, 6, 12]);
    expect(loop.map((i) => i.name)).toEqual(['Lắng Gió', 'Vỗ Cánh', 'Gió Quặt']);
    expect(loop.slice(1).every((i) => i.preferSlot === 1)).toBe(true);
  });
});

describe('makePet', () => {
  beforeEach(resetPetUids);

  it('HP đầy theo cấp, mặc định không mượn', () => {
    expect(makePet('nam-o', 2)).toMatchObject({ speciesId: 'nam-o', level: 2, hp: 36, bond: 0, isLoan: false });
  });
  it('overrides ghi đè trường', () => {
    expect(makePet('bo-den', 1, { hp: 5, isLoan: true })).toMatchObject({ hp: 5, isLoan: true });
  });
  it('uid không trùng và ổn định sau reset', () => {
    const a = [makePet('nam-o', 1), makePet('nam-o', 1), makePet('bo-den', 1)];
    expect(new Set(a.map((p) => p.uid)).size).toBe(3);
    resetPetUids();
    expect(makePet('nam-o', 1).uid).toBe(a[0]!.uid);
  });
  it('loài hoặc cấp không có thì ném lỗi', () => {
    expect(() => makePet('khong-co', 1)).toThrow();
    expect(() => makePet('bo-den', 2)).toThrow();
  });
});

describe('fixedRng', () => {
  it('trả đúng dãy rồi lặp lại', () => {
    const r = fixedRng(0.1, 0.5, 0.9);
    expect([r.next(), r.next(), r.next(), r.next()]).toEqual([0.1, 0.5, 0.9, 0.1]);
  });
  it('int dùng giá trị kế tiếp', () => {
    expect(fixedRng(0.99, 0).int(10)).toBe(9);
  });
});
