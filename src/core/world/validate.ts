import type { RegionId } from '../ids';
import { isKnownFlag } from '../data/flags';
import type { Collider, RegionDef } from './region';

function inCollider(c: Collider, x: number, z: number): boolean {
  if (c.kind === 'circle') return (x - c.x) ** 2 + (z - c.z) ** 2 <= c.r ** 2;
  const rot = c.rot ?? 0;
  const dx = x - c.x;
  const dz = z - c.z;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const lx = dx * cos + dz * sin;
  const lz = -dx * sin + dz * cos;
  return Math.abs(lx) <= c.w / 2 && Math.abs(lz) <= c.d / 2;
}

function findDuplicates(ids: string[]): string[] {
  const seen = new Set<string>();
  const dup = new Set<string>();
  for (const id of ids) (seen.has(id) ? dup : seen).add(id);
  return [...dup];
}

// Trả danh sách lỗi (tiếng Việt); rỗng nghĩa là dữ liệu hợp lệ.
export function validateRegions(regions: Record<RegionId, RegionDef>): string[] {
  const errors: string[] = [];
  for (const [key, r] of Object.entries(regions)) {
    const tag = `Vùng "${r.id}"`;
    if (key !== r.id) errors.push(`${tag}: khóa "${key}" không khớp id`);

    const inside = (x: number, z: number) => x >= 0 && x <= r.size.w && z >= 0 && z <= r.size.d;
    const check = (what: string, x: number, z: number, needs: readonly string[] = []) => {
      if (!inside(x, z)) errors.push(`${tag}: ${what} nằm ngoài kích thước vùng (${x}, ${z})`);
      // Vật cản mở bằng cờ không tính cho đối tượng chỉ hiện khi đã có cờ đó (ví dụ phần thưởng trên gờ đá, T-128).
      if (r.colliders.some((c) => !(c.openWhenFlag !== undefined && needs.includes(c.openWhenFlag)) && inCollider(c, x, z)))
        errors.push(`${tag}: ${what} nằm trong vật cản (${x}, ${z})`);
    };

    for (const c of r.colliders) {
      if (c.openWhenFlag !== undefined && !isKnownFlag(c.openWhenFlag))
        errors.push(`${tag}: vật cản đọc cờ "${c.openWhenFlag}" không có trong danh sách cờ`);
      if (c.openWhenFlag !== undefined && c.kind === 'circle')
        errors.push(`${tag}: vật cản tròn không được có openWhenFlag (chỉ vật cản hộp mới được vẽ)`);
    }
    for (const i of r.interactables)
      for (const f of i.requiresFlags ?? [])
        if (!isKnownFlag(f)) errors.push(`${tag}: đối tượng "${i.id}" đọc cờ "${f}" không có trong danh sách cờ`);
    for (const l of r.links)
      for (const f of l.requiresFlags ?? [])
        if (!isKnownFlag(f)) errors.push(`${tag}: liên kết "${l.gateId}" đọc cờ "${f}" không có trong danh sách cờ`);
    const ledgeIds = new Set((r.ledges ?? []).map((l) => l.id));
    for (const l of r.ledges ?? []) {
      if (!isKnownFlag(l.flag)) errors.push(`${tag}: gờ đá "${l.id}" đọc cờ "${l.flag}" không có trong danh sách cờ`);
      if (!(l.w > 0 && l.d > 0 && l.h > 0)) errors.push(`${tag}: gờ đá "${l.id}" có kích thước không hợp lệ`);
    }
    for (const id of findDuplicates((r.ledges ?? []).map((l) => l.id)))
      errors.push(`${tag}: ID gờ đá "${id}" bị trùng`);
    for (const c of r.colliders)
      if (c.ledgeId !== undefined && !ledgeIds.has(c.ledgeId)) errors.push(`${tag}: vật cản thuộc gờ đá "${c.ledgeId}" không tồn tại`);
    for (const i of r.interactables)
      if (i.opensLedge !== undefined && (!ledgeIds.has(i.opensLedge) || i.abilityId === undefined))
        errors.push(`${tag}: chướng ngại "${i.id}" mở gờ đá "${i.opensLedge}" không hợp lệ (gờ không tồn tại hoặc thiếu abilityId)`);
    for (const l of r.ledges ?? [])
      if (!r.interactables.some((i) => i.opensLedge === l.id && i.abilityId !== undefined))
        errors.push(`${tag}: gờ đá "${l.id}" không có khả năng nào đặt được cờ "${l.flag}"`);
    for (const i of r.interactables)
      if (i.onLedge !== undefined && !ledgeIds.has(i.onLedge)) errors.push(`${tag}: đối tượng "${i.id}" đứng trên gờ đá "${i.onLedge}" không tồn tại`);
    for (const i of r.interactables)
      if ((i.kind === 'field-obstacle' || i.kind === 'observatory') && (typeof i.abilityId !== 'string' || i.abilityId === ''))
        errors.push(`${tag}: chướng ngại "${i.id}" thiếu abilityId`);

    for (const [id, s] of Object.entries(r.spawns)) check(`điểm xuất hiện "${id}"`, s.x, s.z);
    for (const i of r.interactables) check(`đối tượng "${i.id}"`, i.x, i.z, i.requiresFlags ?? []);

    for (const id of findDuplicates(r.interactables.map((i) => i.id)))
      errors.push(`${tag}: ID đối tượng "${id}" bị trùng`);
    for (const id of findDuplicates(r.links.map((l) => l.gateId)))
      errors.push(`${tag}: cổng "${id}" có nhiều hơn một liên kết`);

    const gates = r.interactables.filter((i) => i.kind === 'gate').map((i) => i.id);
    const gateSet = new Set(gates);
    for (const g of gates)
      if (!r.links.some((l) => l.gateId === g)) errors.push(`${tag}: cổng "${g}" không có liên kết`);
    for (const l of r.links) {
      if (!gateSet.has(l.gateId)) errors.push(`${tag}: liên kết trỏ tới cổng "${l.gateId}" không tồn tại`);
      const to = regions[l.toRegion];
      if (!to) errors.push(`${tag}: liên kết "${l.gateId}" trỏ tới vùng "${l.toRegion}" không tồn tại`);
      else if (!(l.toSpawn in to.spawns))
        errors.push(`${tag}: liên kết "${l.gateId}" trỏ tới điểm xuất hiện "${l.toSpawn}" không có trong vùng "${l.toRegion}"`);
    }
  }
  return errors;
}
