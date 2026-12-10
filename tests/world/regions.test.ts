import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import type { RegionDef } from '../../src/core/world/region';
import { validateRegions } from '../../src/core/world/validate';

const clone = (): Record<string, RegionDef> => structuredClone(REGIONS);

describe('dữ liệu vùng', () => {
  it('REGIONS hợp lệ', () => {
    expect(validateRegions(REGIONS)).toEqual([]);
  });
  it('có đủ đối tượng demo', () => {
    const ids = (r: string) => REGIONS[r]!.interactables.map((i) => i.id);
    expect(ids('tram-giao-gioi')).toEqual(expect.arrayContaining(['diep', 'ban-cham-pet', 'dai-do-vet', 'cong-loi-re']));
    expect(ids('loi-re')).toEqual(expect.arrayContaining(['rain-trail-01', 'rain-trail-02', 'gap-nam-o', 'cong-tram']));
    expect(REGIONS['loi-re']!.colliders.filter((c) => c.kind === 'circle').length).toBeGreaterThanOrEqual(2);
  });
});

describe('validateRegions bắt lỗi', () => {
  it('link trỏ spawn sai', () => {
    const r = clone();
    r['loi-re']!.links[0]!.toSpawn = 'khong-co';
    expect(validateRegions(r).join('\n')).toContain('khong-co');
  });
  it('link trỏ vùng sai', () => {
    const r = clone();
    r['loi-re']!.links[0]!.toRegion = 'khong-co';
    expect(validateRegions(r).length).toBeGreaterThan(0);
  });
  it('ID đối tượng trùng', () => {
    const r = clone();
    r['loi-re']!.interactables.push({ id: 'rain-trail-01', kind: 'clue', x: 20, z: 50, radius: 1 });
    expect(validateRegions(r).join('\n')).toContain('trùng');
  });
  it('spawn trong collider', () => {
    const r = clone();
    r['loi-re']!.spawns['tu-tram'] = { x: 4, z: 30, facing: 0 };
    expect(validateRegions(r).join('\n')).toContain('vật cản');
  });
  it('đối tượng ngoài vùng', () => {
    const r = clone();
    r['loi-re']!.interactables[1]!.x = 99;
    expect(validateRegions(r).join('\n')).toContain('ngoài');
  });
  it('cổng không có link', () => {
    const r = clone();
    r['loi-re']!.links = [];
    expect(validateRegions(r).join('\n')).toContain('không có liên kết');
  });
});
