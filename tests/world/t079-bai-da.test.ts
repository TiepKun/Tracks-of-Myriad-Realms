import { describe, expect, it } from 'vitest';
import { REGIONS } from '../../src/core/data/regions';
import { applyCommand } from '../../src/core/state/apply';
import { HERO_RADIUS, stepHero } from '../../src/core/world/move';
import type { Vec2 } from '../../src/core/world/move';
import type { RegionDef } from '../../src/core/world/region';
import { validateRegions } from '../../src/core/world/validate';
import { ctx, loan, stateWith } from '../helpers/t039';

const bai = REGIONS['bai-da-chi-phuong']!;
const loi = REGIONS['loi-re']!;
const at = (r: RegionDef, id: string) => r.interactables.find((i) => i.id === id)!;

/** Đi thẳng từng đoạn tới các điểm; trả vị trí cuối và điểm xa nhất trượt (nếu kẹt). */
function walkPath(region: RegionDef, path: Vec2[], flags: readonly string[]): Vec2[] {
  const stops: Vec2[] = [];
  let p = path[0]!;
  for (const t of path.slice(1)) {
    for (let i = 0; i < 600 && Math.hypot(t.x - p.x, t.z - p.z) > 0.4; i++) {
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      p = stepHero(p, { x: (t.x - p.x) / d, z: (t.z - p.z) / d }, 5, 50, region, HERO_RADIUS, flags);
    }
    stops.push(p);
  }
  return stops;
}

describe('T-079 Bãi Đá Chỉ Phương', () => {
  it('REGIONS hợp lệ và có đủ vật', () => {
    expect(validateRegions(REGIONS)).toEqual([]);
    expect(bai.name).toBe('Bãi Đá Chỉ Phương');
    expect(bai.interactables.map((i) => [i.id, i.kind])).toEqual(
      expect.arrayContaining([
        ['cu-manh-moi-1', 'clue'], ['cu-manh-moi-2', 'clue'], ['gap-cu-la-ban', 'encounter'],
        ['dai-quan-sat', 'observatory'], ['cong-loi-re-bac', 'gate'],
      ]),
    );
  });

  it('cổng hai chiều khớp nhau; spawn ngoài tầm tương tác mọi cổng của vùng đích', () => {
    expect(bai.links).toEqual([{ gateId: 'cong-loi-re-bac', toRegion: 'loi-re', toSpawn: 'tu-bai-da' }]);
    expect(loi.links.find((l) => l.gateId === 'cong-bai-da')).toMatchObject({ toRegion: 'bai-da-chi-phuong', toSpawn: 'tu-loi-re' });
    for (const [reg, spawnId, gateId] of [[bai, 'tu-loi-re', 'cong-loi-re-bac'], [loi, 'tu-bai-da', 'cong-bai-da']] as const) {
      const sp = reg.spawns[spawnId]!;
      for (const g of reg.interactables.filter((i) => i.kind === 'gate')) {
        expect(Math.hypot(g.x - sp.x, g.z - sp.z), `${reg.id}/${spawnId} vs ${g.id}`).toBeGreaterThan(g.radius + 2.5);
      }
      expect(Math.hypot(at(reg, gateId).x - sp.x, at(reg, gateId).z - sp.z)).toBeGreaterThanOrEqual(5);
    }
  });

  it('liên thông: spawn -> manh mối 1 -> 2 -> điểm gặp -> Đài Quan Sát -> cổng về', () => {
    const sp = bai.spawns['tu-loi-re']!;
    const ids = ['cu-manh-moi-1', 'cu-manh-moi-2', 'gap-cu-la-ban', 'dai-quan-sat', 'cong-loi-re-bac'];
    const path: Vec2[] = [
      { x: sp.x, z: sp.z },
      { x: 14, z: 27 }, // manh mối 1
      { x: 22, z: 27 }, { x: 31, z: 25 }, // manh mối 2
      { x: 24, z: 25 }, { x: 24, z: 17 }, // điểm gặp
      { x: 28, z: 17 }, { x: 28, z: 10 }, { x: 31, z: 10 }, // Đài
      { x: 28, z: 10 }, { x: 28, z: 18 }, { x: 14, z: 18 }, { x: 8, z: 20 }, { x: 4, z: 20 }, // cổng về
    ];
    const stops = walkPath(bai, path, []);
    stops.forEach((s, i) => expect(Math.hypot(s.x - path[i + 1]!.x, s.z - path[i + 1]!.z), `đoạn ${i}`).toBeLessThan(0.5));
    // mỗi vật nằm trong tầm E (radius + 2,5) tại điểm dừng tương ứng
    const stopAt = (i: number) => stops[i]!;
    const reach = (id: string, p: Vec2) => Math.hypot(at(bai, id).x - p.x, at(bai, id).z - p.z) <= at(bai, id).radius + 2.5;
    expect(reach(ids[0]!, stopAt(0))).toBe(true);
    expect(reach(ids[1]!, stopAt(2))).toBe(true);
    expect(reach(ids[2]!, stopAt(4))).toBe(true);
    expect(reach(ids[3]!, stopAt(7))).toBe(true);
    expect(reach(ids[4]!, stopAt(12))).toBe(true);
  });

  it('Lối Rễ: từ khoảng trống sau vách mưa tới cổng Bãi Đá và về spawn tu-bai-da', () => {
    const from = loi.spawns['sau-luong-mua']!;
    const gate = at(loi, 'cong-bai-da');
    const stops = walkPath(loi, [{ x: from.x, z: from.z }, { x: gate.x, z: gate.z + 0.5 }, { x: 48, z: 2.5 }], ['mo-luong-mua']);
    expect(Math.hypot(stops[0]!.x - gate.x, stops[0]!.z - gate.z)).toBeLessThan(gate.radius + 2.5);
    expect(stops[1]!.x).toBeCloseTo(48, 0);
  });

  it('cổng Lối Rễ -> Bãi Đá bị chặn khi thiếu cờ mo-luong-mua, mở khi có', () => {
    const base = stateWith([loan()], { regionId: 'loi-re', checkpointId: 'loi-re', flags: ['nhan-bo-den'] });
    const no = applyCommand(base, { kind: 'UseGate', gateId: 'cong-bai-da' }, ctx);
    expect(no.ok).toBe(false);
    const yes = applyCommand(
      { ...base, persistent: { ...base.persistent, flags: ['nhan-bo-den', 'mo-luong-mua'] } },
      { kind: 'UseGate', gateId: 'cong-bai-da' }, ctx,
    );
    expect(yes.ok).toBe(true);
    if (yes.ok) expect(yes.state.persistent.regionId).toBe('bai-da-chi-phuong');
    // chiều về
    const home = applyCommand(
      stateWith([loan()], { regionId: 'bai-da-chi-phuong', checkpointId: 'bai-da-chi-phuong', flags: ['nhan-bo-den', 'mo-luong-mua'] }),
      { kind: 'UseGate', gateId: 'cong-loi-re-bac' }, ctx,
    );
    expect(home.ok && home.state.persistent.regionId).toBe('loi-re');
  });
});
