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
  it('đối tượng đứng trên gờ không tồn tại', () => {
    const r = clone();
    r['bai-da-chi-phuong']!.interactables.find((i) => i.id === 'hat-tren-go')!.onLedge = 'khong-co';
    expect(validateRegions(r).join('\n')).toContain('khong-co');
  });
  it('gờ đá không có chướng ngại nào mở được', () => {
    const r = clone();
    delete r['bai-da-chi-phuong']!.interactables.find((i) => i.id === 'go-da')!.opensLedge;
    expect(validateRegions(r).join('\n')).toContain('không có khả năng nào đặt được cờ');
  });
  it('chướng ngại mở gờ không tồn tại', () => {
    const r = clone();
    r['bai-da-chi-phuong']!.interactables.find((i) => i.id === 'go-da')!.opensLedge = 'khong-co';
    expect(validateRegions(r).join('\n')).toContain('khong-co');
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

describe('spawn đích không nằm trong tầm gợi ý cổng', () => {
  it('mọi link: spawn đích cách mọi gate của vùng đích hơn radius + 2,5 m (và ≥ 5 m từ cổng đi qua)', async () => {
    const { REGIONS } = await import('../../src/core/data/regions');
    for (const reg of Object.values(REGIONS)) {
      for (const link of reg.links) {
        const dest = REGIONS[link.toRegion]!;
        const sp = dest.spawns[link.toSpawn]!;
        for (const g of dest.interactables.filter((i) => i.kind === 'gate')) {
          expect(Math.hypot(g.x - sp.x, g.z - sp.z), `${link.toRegion}/${link.toSpawn} vs ${g.id}`).toBeGreaterThan(g.radius + 2.5);
        }
      }
    }
  });
});

describe('T-077 validateRegions kiểm cờ', () => {
  it('requiresFlags lạ của đối tượng và liên kết bị bắt; cờ tamed:* được chấp nhận', () => {
    const r = clone();
    r['tram-giao-gioi']!.interactables[0]!.requiresFlags = ['co-la'];
    r['tram-giao-gioi']!.links[0]!.requiresFlags = ['co-la-2'];
    const msg = validateRegions(r).join('\n');
    expect(msg).toContain('co-la');
    expect(msg).toContain('co-la-2');
    const ok = clone();
    ok['tram-giao-gioi']!.interactables[0]!.requiresFlags = ['tamed:gap-nam-o'];
    expect(validateRegions(ok)).toEqual([]);
  });
  it('collider tròn có openWhenFlag bị cấm', () => {
    const r = clone();
    r['loi-re']!.colliders.push({ kind: 'circle', x: 40, z: 40, r: 1, openWhenFlag: 'mo-luong-mua' });
    expect(validateRegions(r).join('\n')).toContain('tròn');
  });
});
