import { describe, expect, it } from 'vitest';
import { ENCOUNTERS } from '../../src/core/data/encounters';
import { FLAG_CHI_CONG_XONG, FLAG_MO_LUONG_MUA } from '../../src/core/data/flags';
import { REGIONS } from '../../src/core/data/regions';
import { validateData } from '../../src/core/data/validate-data';
import { HERO_RADIUS } from '../../src/core/world/move';
import type { Collider, RegionDef } from '../../src/core/world/region';
import { validateRegions } from '../../src/core/world/validate';
import { findInteractable } from '../../src/game/interact';
import type { FieldCtx } from '../../src/game/interact';
import type { PetInstance } from '../../src/core/state/types';
import { kinds, ok, playOut, reason, start, stateWith } from '../helpers/t039';

// T-154 (duyệt T-137, M6 §3.7 "Nấm Ô Lv. 2 + Cú + một pet nữa"): Ốc Bậc Thang có đường chơi thật trước Khe Gai.
// Vật neo `gap-oc` ở hốc rễ góc vách đông Lối Rễ, sau luồng mưa (GDD D04: "Hốc rễ cạnh lối chính có cuộc săn Ốc"),
// trên lối duy nhất từ vách mưa sang Bãi Đá và Khe Gai (duyệt vòng 2). Thắng mới thuần hóa, đánh lại bị từ chối, như gap-nam-o / gap-cu-la-ban.

const LOI_RE = REGIONS['loi-re']!;
const anchorOf = (id: string) => LOI_RE.interactables.find((i) => i.id === id);

/** Hình tròn bán kính r ở (x, z) có chạm collider không (cùng quy ước xoay với core/world/move.ts). */
function hits(c: Collider, x: number, z: number, r: number): boolean {
  if (c.kind === 'circle') return Math.hypot(x - c.x, z - c.z) < c.r + r;
  const rot = c.rot ?? 0;
  const dx = x - c.x;
  const dz = z - c.z;
  const lx = dx * Math.cos(rot) + dz * Math.sin(rot);
  const lz = -dx * Math.sin(rot) + dz * Math.cos(rot);
  const ox = Math.max(0, Math.abs(lx) - c.w / 2);
  const oz = Math.max(0, Math.abs(lz) - c.d / 2);
  return Math.hypot(ox, oz) < r;
}

/**
 * BFS lưới 0,5 m trên mặt phẳng: nút đi được khi nhân vật không chạm collider đang đóng (theo cờ), trong biên, và không
 * nằm trong vùng `cut` (nếu có; dùng để coi tầm gợi ý E của một vật là vật cản).
 */
function reachable(
  reg: RegionDef, from: { x: number; z: number }, flags: readonly string[], cut?: (x: number, z: number) => boolean,
): (p: { x: number; z: number }) => boolean {
  const s = 0.5;
  const R = HERO_RADIUS;
  const nx = Math.floor(reg.size.w / s);
  const nz = Math.floor(reg.size.d / s);
  const solid = reg.colliders.filter((c) => c.openWhenFlag === undefined || !flags.includes(c.openWhenFlag));
  const free = (i: number, j: number): boolean => {
    const x = i * s;
    const z = j * s;
    if (x < R || z < R || x > reg.size.w - R || z > reg.size.d - R) return false;
    if (cut?.(x, z)) return false;
    return !solid.some((c) => hits(c, x, z, R));
  };
  const near = (p: { x: number; z: number }): Array<[number, number]> => {
    const out: Array<[number, number]> = [];
    const ci = Math.round(p.x / s);
    const cj = Math.round(p.z / s);
    for (let di = -1; di <= 1; di++) {
      for (let dj = -1; dj <= 1; dj++) {
        const i = ci + di;
        const j = cj + dj;
        if (i >= 0 && j >= 0 && i <= nx && j <= nz && free(i, j) && Math.hypot(i * s - p.x, j * s - p.z) <= 0.75) out.push([i, j]);
      }
    }
    return out;
  };
  const seen = new Set<string>();
  const queue = near(from);
  for (const [i, j] of queue) seen.add(`${i},${j}`);
  while (queue.length > 0) {
    const [i, j] = queue.shift()!;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a > nx || b > nz || seen.has(`${a},${b}`) || !free(a, b)) continue;
      seen.add(`${a},${b}`);
      queue.push([a, b]);
    }
  }
  return (p) => near(p).some(([i, j]) => seen.has(`${i},${j}`));
}

describe('T-154 dữ liệu: vật neo gap-oc', () => {
  it('điểm gặp gap-oc ở Lối Rễ có vật neo kind encounter, mở sau luồng mưa; dữ liệu hợp lệ', () => {
    const enc = ENCOUNTERS['gap-oc']!;
    expect(enc).toMatchObject({ regionId: 'loi-re', anchorId: 'gap-oc', speciesId: 'oc-bac-thang', tameable: true });
    expect(anchorOf(enc.anchorId)).toMatchObject({ kind: 'encounter', requiresFlags: [FLAG_MO_LUONG_MUA] });
    expect(validateData()).toEqual([]);
    expect(validateRegions(REGIONS)).toEqual([]);
  });

  it('tới được từ cổng Trạm sau khi mở luồng mưa, chưa mở thì không tới được (đặt sau Che Mưa, trước kết demo)', () => {
    const a = anchorOf('gap-oc')!;
    const fromTram = LOI_RE.spawns['tu-tram']!;
    expect(reachable(LOI_RE, fromTram, [FLAG_MO_LUONG_MUA])(a)).toBe(true);
    expect(reachable(LOI_RE, fromTram, [])(a)).toBe(false);
    // Cùng vùng liên thông với cổng Bãi Đá và Khe Gai (khe mở sau kết demo, nên Ốc nằm trước Khe Gai trên đường chơi).
    const open = reachable(LOI_RE, fromTram, [FLAG_MO_LUONG_MUA, FLAG_CHI_CONG_XONG]);
    for (const id of ['cong-bai-da', 'khe-gai']) expect(open(anchorOf(id)!), id).toBe(true);
    // Đường cũ vẫn tới được (vật neo không phải collider, không chặn gì).
    for (const id of ['rain-trail-01', 'rain-trail-02', 'gap-nam-o', 'ria-luong-mua', 'cong-tram']) expect(open(anchorOf(id)!), id).toBe(true);
  });

  it('không giành gợi ý E của vật khác: tầm E của gap-oc không chồng tầm E của vật nào, không chạm điểm xuất hiện', () => {
    const REACH = 2.5; // tầm mặc định của findInteractable
    const a = anchorOf('gap-oc')!;
    for (const i of LOI_RE.interactables) {
      if (i.id === a.id) continue;
      expect(Math.hypot(i.x - a.x, i.z - a.z), i.id).toBeGreaterThan(i.radius + REACH + a.radius + REACH);
    }
    // Vừa vào vùng (mọi điểm xuất hiện của Lối Rễ) không bị mời đánh Ốc.
    for (const [id, sp] of Object.entries(LOI_RE.spawns)) expect(Math.hypot(sp.x - a.x, sp.z - a.z), id).toBeGreaterThan(a.radius + REACH);
    // Đứng tại vật neo thì gợi ý là tiếp cận Ốc.
    const c: FieldCtx = { flags: [FLAG_MO_LUONG_MUA], pets: [], followerUid: null, followerVisible: false };
    expect(findInteractable(LOI_RE, { x: a.x, z: a.z }, [], undefined, c)).toMatchObject({ interactable: { id: 'gap-oc' }, hint: 'E · Tiếp cận' });
  });

  it('duyệt vòng 2: không đi lướt qua được, mọi đường từ phía vách mưa sang cổng Bãi Đá hoặc Khe Gai đều qua tầm gợi ý E của Ốc', () => {
    // GDD D04: "Hốc rễ cạnh lối chính". Ốc là tùy chọn, không có câu dẫn, nên vật neo phải nằm trên đường mọi người chơi
    // đi qua: lối duy nhất sau vách mưa sang phía đông (Bãi Đá có Cú và Chỉ Cổng, Khe Gai sau kết demo).
    const REACH = 2.5;
    const a = anchorOf('gap-oc')!;
    const inE = (x: number, z: number): boolean => Math.hypot(x - a.x, z - a.z) <= a.radius + REACH;
    const flags = [FLAG_MO_LUONG_MUA, FLAG_CHI_CONG_XONG];
    for (const sp of ['tu-tram', 'sau-luong-mua']) {
      const from = LOI_RE.spawns[sp]!;
      const open = reachable(LOI_RE, from, flags);
      const cut = reachable(LOI_RE, from, flags, inE);
      for (const id of ['cong-bai-da', 'khe-gai']) {
        expect(open(anchorOf(id)!), `${sp} → ${id} (đối chứng)`).toBe(true);
        expect(cut(anchorOf(id)!), `${sp} → ${id} mà không qua tầm E của Ốc`).toBe(false);
      }
    }
    // Đường thẳng dọc lối sau vách mưa (z 2,5) từ chỗ qua vách tới cổng Bãi Đá: có một đoạn gợi ý là Ốc.
    const c: FieldCtx = { flags, pets: [], followerUid: null, followerVisible: false };
    const seen: number[] = [];
    for (let x = 24; x <= 56; x += 0.25) {
      const f = findInteractable(LOI_RE, { x, z: 2.5 }, [], undefined, c);
      if (f?.interactable.id === 'gap-oc') {
        expect(f.hint).toBe('E · Tiếp cận');
        seen.push(x);
      }
    }
    expect(seen.length, 'đi dọc z 2,5 không lần nào thấy gợi ý Ốc').toBeGreaterThan(0);
  });
});

describe('T-154 luật: gặp Ốc, thắng mới thuần hóa, đánh lại bị từ chối', () => {
  const NAM: PetInstance = { uid: 'pet:gap-nam-o', speciesId: 'nam-o', level: 2, hp: 36, bond: 1, isLoan: false };
  const BO1: PetInstance = { uid: 'loan:bo-den-1', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
  const BO2: PetInstance = { uid: 'loan:bo-den-2', speciesId: 'bo-den', level: 1, hp: 32, bond: 0, isLoan: true };
  const FLAGS = ['nhan-bo-den', 'tamed:gap-nam-o', 'd03-ve-tram', 'muon-doi-san'];
  const here = (flags: string[]) => stateWith([NAM, BO1, BO2], { flags });

  it('chưa mở luồng mưa: từ chối (vật neo cần cờ mo-luong-mua)', () => {
    expect(reason(here(FLAGS), { kind: 'StartEncounter', encounterId: 'gap-oc' })).toContain('chưa mở');
  });

  it('đủ cờ: vào trận, thắng thì chờ thuần hóa; chọn đúng thì có pet:gap-oc; đánh lại bị từ chối', () => {
    const s0 = here([...FLAGS, FLAG_MO_LUONG_MUA]);
    const fought = playOut(start(s0, 'gap-oc'));
    expect(kinds(fought.last.events)).toContain('taming-pending');
    expect(fought.state.persistent.pendingTaming).toMatchObject({ encounterId: 'gap-oc', speciesId: 'oc-bac-thang' });
    // Thuần hóa trước khi thắng là không có: chưa thắng thì không có pendingTaming (kiểm ở ca trên), chọn sai không thêm pet.
    const wrong = ok(fought.state, { kind: 'ChooseTamingAction', actionId: 'goi-to-tieng' });
    expect(wrong.state.persistent.pets.some((p) => p.uid === 'pet:gap-oc')).toBe(false);
    const tamed = ok(wrong.state, { kind: 'ChooseTamingAction', actionId: 'ke-thanh-go' });
    const p = tamed.state.persistent;
    expect(p.pets.find((x) => x.uid === 'pet:gap-oc')).toMatchObject({ speciesId: 'oc-bac-thang', level: 1, hp: 38, isLoan: false });
    expect(p.flags).toContain('tamed:gap-oc');
    expect(p.pendingTaming).toBeNull();
    expect(reason(tamed.state, { kind: 'StartEncounter', encounterId: 'gap-oc' })).toContain('thuần hóa');
  });
});
