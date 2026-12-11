import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { SPECIES } from '../../src/core/data/species';
import { HUNTS, TRACE_MO_PCT, TRACE_RO_PCT } from '../../src/core/data/traces';
import { validateData, validateHunts } from '../../src/core/data/validate-data';
import { REWARDS } from '../../src/core/data/rewards';
import { HUNT } from '../helpers/t078';

describe('T-078 dữ liệu cuộc săn', () => {
  it('dữ liệu thật hợp lệ và khớp spec', () => {
    expect(validateData()).toEqual([]);
    expect(Object.keys(HUNTS)).toEqual(['san-cu-la-ban']);
    expect(HUNTS['san-cu-la-ban']).toMatchObject({ speciesId: 'cu-la-ban', encounterId: 'gap-cu-la-ban' });
    expect(HUNTS['san-cu-la-ban']!.clues.map((c) => c.id)).toEqual(['cu-manh-moi-1', 'cu-manh-moi-2']);
    expect([TRACE_MO_PCT, TRACE_RO_PCT]).toEqual([70, 30]);
    expect(REWARDS['nang-cap-dau-ve-do-vet']).toEqual({ itemId: 've-do-vet', amount: 1 });
  });

  const v = (h: Partial<typeof HUNT>, key = 'san-cu-la-ban') => validateHunts({ [key]: { ...HUNT, ...h } }, SPECIES, ENCOUNTERS);
  it.each([
    ['id lệch', { id: 'khac' }, /id lệch/],
    ['loài lạ', { speciesId: 'ma' }, /speciesId/],
    ['điểm gặp lạ', { encounterId: 'khong-co' }, /encounterId/],
    ['điểm gặp lệch loài', { encounterId: 'gap-nam-o' }, /lệch/],
    ['không có manh mối', { clues: [] }, /ít nhất một/],
    ['manh mối trùng', { clues: [HUNT.clues[0]!, HUNT.clues[0]!] }, /trùng/],
    ['thiếu anchorId', { clues: [{ id: 'a', anchorId: '' }] }, /anchorId/],
  ])('từ chối: %s', (_n, patch, re) => {
    expect(v(patch).join('\n')).toMatch(re);
  });

  it('hai cuộc săn cùng điểm gặp bị từ chối', () => {
    const e = validateHunts({ 'san-cu-la-ban': HUNT, 'san-2': { ...HUNT, id: 'san-2' } }, SPECIES, ENCOUNTERS);
    expect(e.join('\n')).toMatch(/đã có cuộc săn khác/);
  });
  it('điểm gặp không thuần hóa được bị từ chối', () => {
    const enc = { ...ENCOUNTERS, 'gap-cu-la-ban': { ...ENCOUNTERS['gap-cu-la-ban']!, tameable: false } };
    expect(validateHunts({ 'san-cu-la-ban': HUNT }, SPECIES, enc).join('\n')).toMatch(/không thuần hóa/);
  });
});
