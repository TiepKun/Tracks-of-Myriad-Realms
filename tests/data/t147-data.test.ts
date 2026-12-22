import { describe, expect, it } from 'vitest';
import { DUNGEONS } from '../../src/core/data/dungeons';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { FLAG_VAO_HANG_RE_GAI, KNOWN_FLAGS, isKnownFlag } from '../../src/core/data/flags';
import { FLAG_VAO_HANG_RE_GAI as OUTFIT_FLAG } from '../../src/core/data/outfits';
import type { EncounterDef } from '../../src/core/data/types';
import { validateData, validateDungeonEncounters } from '../../src/core/data/validate-data';

// T-147 · sửa theo review T-135: G1 (id phòng = id vùng của trận hang), G4 (cờ vào hang), G6 (giáp cần elementCounter).

const rooms = new Set(Object.values(DUNGEONS).flatMap((d) => d.rooms.map((r) => r.id)));
const enc = (over: Partial<EncounterDef>): EncounterDef => ({
  id: 'x', speciesId: 'nam-o', regionId: 'loi-re', anchorId: 'x', enemyHp: 10, intentLoop: ['xoe-tan'],
  tameable: false, requiresFlags: [], ...over,
});

describe('T-147 G1 · trận hang nằm ở phòng có thật', () => {
  it('mọi điểm gặp bật elementCounter có regionId là id phòng trong DUNGEONS (bộ hrg-<số>-<tên>)', () => {
    const hang = Object.values(ENCOUNTERS).filter((e) => e.elementCounter === true);
    expect(hang.length).toBeGreaterThanOrEqual(4);
    for (const e of hang) {
      expect(rooms.has(e.regionId), e.id).toBe(true);
      expect(e.regionId).toMatch(/^hrg-\d-/);
    }
    expect(validateData()).toEqual([]);
  });
  it('validateDungeonEncounters bắt regionId không phải phòng', () => {
    const errs = validateDungeonEncounters({ a: enc({ id: 'a', regionId: 'hang-cua-re', elementCounter: true }) }, DUNGEONS);
    expect(errs.join('\n')).toContain('không phải phòng hang');
    expect(validateDungeonEncounters({ a: enc({ id: 'a', regionId: 'hrg-1-cua-re', elementCounter: true }) }, DUNGEONS)).toEqual([]);
  });
});

describe('T-147 G6 · địch có giáp ở điểm gặp không bật elementCounter là lỗi dữ liệu', () => {
  it('armor > 0 mà không elementCounter: báo lỗi; armor 0 hoặc có elementCounter: không lỗi', () => {
    const armored = { speciesId: 'nam-o', hp: 10, intentLoop: ['xoe-tan'], armor: 2 };
    const errs = validateDungeonEncounters({ a: enc({ id: 'a', enemies: [armored, null, null] }) }, DUNGEONS);
    expect(errs).toHaveLength(1);
    expect(errs[0]).toContain('giáp 2');
    const zero = { ...armored, armor: 0 };
    expect(validateDungeonEncounters({ a: enc({ id: 'a', enemies: [zero, null, null] }) }, DUNGEONS)).toEqual([]);
    expect(validateDungeonEncounters({
      a: enc({ id: 'a', regionId: 'hrg-5-long-re', elementCounter: true, enemies: [armored, null, null] }),
    }, DUNGEONS)).toEqual([]);
  });
});

describe('T-147 G4 · cờ vao-hang-re-gai', () => {
  it('nằm trong KNOWN_FLAGS, hằng ở flags.ts và outfits.ts là một', () => {
    expect(FLAG_VAO_HANG_RE_GAI).toBe('vao-hang-re-gai');
    expect(OUTFIT_FLAG).toBe(FLAG_VAO_HANG_RE_GAI);
    expect(KNOWN_FLAGS).toContain(FLAG_VAO_HANG_RE_GAI);
    expect(isKnownFlag(FLAG_VAO_HANG_RE_GAI)).toBe(true);
  });
});
