import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DUNGEONS } from '../../../src/core/data/dungeons';
import { KNOWN_FLAGS } from '../../../src/core/data/flags';
import { GAME_DATA } from '../../../src/core/data/game-data';
import { REGIONS } from '../../../src/core/data/regions';
import { dungeonRegionView, roomOf } from '../../../src/core/state/dungeon';
import { HERO_RADIUS } from '../../../src/core/world/move';
import type { Collider } from '../../../src/core/world/region';
import { roomProjection, ROOM_PROJ, toTexel } from '../../../src/render/pixel/project';
import { ACTOR_SHEETS, atlasCatalog, ledgeUnder, parseActorManifest, parseRoomManifest, withActors } from '../../../src/render/pixel/room-atlas';
import type { RoomManifest } from '../../../src/render/pixel/room-atlas';
import { colliderSortZ } from '../../../src/render/pixel/ysort';

// T-153. Atlas pixel 2D của các phòng Hang Rễ Gai (scripts/pixel/xuat-phong-mau.py) khớp dữ liệu vùng thật theo hai
// chiều: mỗi vật cản của vùng có đúng một hình vẽ cho nó và hình không bịa vật cản; gai cửa chỉ ở cổng đi tiếp khóa
// được theo luật hang; Đài Lửa, điểm gặp, gờ đá đúng vật của vùng; cùng phép chiếu với renderer.

const PIXEL = join(__dirname, '../../../src/assets/pixel');
const ACTOR_DIR = 'chung';
const read = (dir: string): unknown => JSON.parse(readFileSync(join(PIXEL, dir, 'manifest.json'), 'utf8'));
const roomDirs = readdirSync(PIXEL, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== ACTOR_DIR).map((d) => d.name);
const rooms = roomDirs.map((dir) => ({ dir, m: parseRoomManifest(read(dir)) }));

/** Cỡ ảnh PNG đọc từ khối IHDR (byte 16–23). */
function pngSize(dir: string, file: string): { w: number; h: number } {
  const b = readFileSync(join(PIXEL, dir, file));
  expect(b.subarray(1, 4).toString('latin1')).toBe('PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const sameCollider = (a: Collider, b: Collider): boolean =>
  a.kind === b.kind && a.x === b.x && a.z === b.z &&
  (a.kind === 'circle' ? b.kind === 'circle' && a.r === b.r : b.kind === 'box' && a.w === b.w && a.d === b.d && (a.rot ?? 0) === (b.rot ?? 0));

function sheetsOk(dir: string, m: Pick<RoomManifest, 'sheets'>): void {
  for (const [name, s] of Object.entries(m.sheets)) {
    const size = pngSize(dir, s.file);
    expect(size.w, name).toBe(s.w * s.cols);
    expect(size.h % s.h, name).toBe(0);
    expect(s.ax >= 0 && s.ax < s.w && s.ay >= 0 && s.ay < s.h, name).toBe(true);
    const frames = (size.w / s.w) * (size.h / s.h);
    for (const [c, clip] of Object.entries(s.clips)) for (const f of clip.frames) expect(f, `${name}.${c}`).toBeLessThan(frames);
  }
}

describe('atlas phòng: có cho các phòng hang và đúng phòng', () => {
  it('Cửa Rễ có atlas (thư mục cua-re), mỗi atlas là một phòng của hang, không trùng phòng', () => {
    expect(rooms.find((r) => r.dir === 'cua-re')?.m.id).toBe('hrg-1-cua-re');
    for (const { dir, m } of rooms) expect(roomOf(m.id, DUNGEONS), dir).toBeDefined();
    expect(new Set(rooms.map((r) => r.m.id)).size).toBe(rooms.length);
  });
  it('đủ năm phòng của Hang Rễ Gai, mỗi phòng một atlas', () => {
    const hang = Object.values(DUNGEONS).find((d) => d.rooms.some((r) => r.id === 'hrg-1-cua-re'))!;
    expect(rooms.map((r) => r.m.id).sort()).toEqual(hang.rooms.map((r) => r.id).sort());
  });
  it('phòng boss: Nhạn bị rễ trói hiện tới khi có cờ cứu của hang, ổ boss đổi hình khi thắng', () => {
    const hang = Object.values(DUNGEONS).find((d) => d.rooms.some((r) => r.id === 'hrg-1-cua-re'))!;
    const boss = rooms.find((r) => r.m.id === hang.bossRoomId)!.m;
    const bound = boss.flagArt.filter((a) => a.flag === hang.rescue!.flag);
    expect(bound.map((a) => a.whenSet)).toEqual([false]);
    const enc = REGIONS[hang.bossRoomId]!.interactables.find((i) => i.kind === 'encounter')!;
    expect(boss.encounters.filter((e) => e.anchorId === enc.id).map((e) => e.whenCleared).sort()).toEqual([false, true]);
  });
  it('ledgeUnder: biên mặt gờ tính là trong, ngoài mặt gờ thì không có', () => {
    const ledges = [{ ledgeId: 'g', sheet: 's', x: 19, z: 11, sortZ: 11, box: { x: 19, z: 9, w: 6, d: 4 }, h: 0.9 }];
    expect(ledgeUnder(ledges, 19, 8.8)?.ledgeId).toBe('g');
    expect(ledgeUnder(ledges, 16, 11)?.ledgeId).toBe('g');
    expect(ledgeUnder(ledges, 19, 11.01)).toBeUndefined();
    expect(ledgeUnder(ledges, 15.9, 9)).toBeUndefined();
  });
  it('Cửa Rễ giữ phép chiếu của bước 1', () => {
    expect(rooms.find((r) => r.dir === 'cua-re')!.m.proj).toEqual(ROOM_PROJ);
  });
});

describe.each(rooms)('atlas $dir', ({ dir, m }) => {
  const region = REGIONS[m.id]!;
  it('dùng phép chiếu chuẩn theo cỡ vùng (renderer và script cùng số)', () => {
    expect(region).toBeDefined();
    expect(m.proj).toEqual(roomProjection(region.size));
  });
  it('mỗi vật cản (không thuộc gờ đá) của vùng có đúng một hình, khóa Y-sort theo vật cản', () => {
    for (const c of region.colliders.filter((x) => x.ledgeId === undefined)) {
      const art = m.props.filter((p) => sameCollider(p.collider, c));
      expect(art, JSON.stringify(c)).toHaveLength(1);
      expect(art[0]!.sortZ).toBeCloseTo(colliderSortZ(c), 9);
    }
  });
  it('không có hình vẽ vật cản không có trong dữ liệu vùng', () => {
    for (const p of m.props) {
      expect(region.colliders.some((c) => c.ledgeId === undefined && sameCollider(p.collider, c)), p.id).toBe(true);
    }
  });
  it('mỗi gờ đá có đúng một khối vẽ, đúng mặt gờ và độ cao; vật cản thuộc gờ đều có khối của gờ', () => {
    for (const l of region.ledges ?? []) {
      const art = m.ledges.filter((a) => a.ledgeId === l.id);
      expect(art, l.id).toHaveLength(1);
      expect(art[0]!.box).toEqual({ x: l.x, z: l.z, w: l.w, d: l.d });
      expect(art[0]!.h).toBe(l.h);
      expect(art[0]!.sortZ).toBeCloseTo(l.z + l.d / 2, 9);
    }
    for (const c of region.colliders) if (c.ledgeId !== undefined) expect(m.ledges.some((a) => a.ledgeId === c.ledgeId)).toBe(true);
    for (const a of m.ledges) expect((region.ledges ?? []).some((l) => l.id === a.ledgeId), a.ledgeId).toBe(true);
  });
  it('gai chặn cửa đúng các cổng đi tiếp khóa được (phòng chưa xong), nằm trong ô cửa vách bắc', () => {
    const lockable = dungeonRegionView(region, { dungeons: {} }, GAME_DATA).lockedGates;
    expect(m.gates.map((g) => g.gateId).sort()).toEqual([...lockable].sort());
    for (const g of m.gates) {
      expect(g.whenLocked).toBe(true);
      const i = region.interactables.find((x) => x.id === g.gateId);
      expect(i?.kind).toBe('gate');
      expect(Math.abs(i!.x - g.x)).toBeLessThan(0.5);
      // Gai nằm trong ô cửa ở vách bắc: người áp sát cửa (chân ở z ≥ bán kính) luôn vẽ sau, không bị gai che (review T-153).
      expect(g.sortZ).toBeLessThan(HERO_RADIUS);
    }
  });
  it('Đài Lửa Tinh: đúng các vật brazier của vùng, đặt đúng chỗ, có clip tắt và cháy', () => {
    const want = region.interactables.filter((i) => i.kind === 'brazier');
    expect(m.braziers.map((b) => b.id).sort()).toEqual(want.map((i) => i.id).sort());
    for (const b of m.braziers) {
      const i = want.find((x) => x.id === b.id)!;
      expect([b.x, b.z]).toEqual([i.x, i.z]);
      expect(b.sortZ).toBe(b.z);
      const clips = m.sheets[b.sheet]!.clips;
      expect(clips['tat']?.loop).toBe(true);
      expect(clips['chay']?.loop).toBe(true);
      if (clips['kich']) expect(clips['kich'].loop).toBe(false);
    }
  });
  it('hình ở điểm gặp gắn với điểm gặp thật của vùng', () => {
    for (const e of m.encounters) {
      const i = region.interactables.find((x) => x.id === e.anchorId);
      expect(i?.kind, e.anchorId).toBe('encounter');
    }
  });
  it('hình theo cờ dùng cờ có thật (cờ đã biết hoặc cờ gờ đá của vùng)', () => {
    const ledgeFlags = (region.ledges ?? []).map((l) => l.flag);
    for (const a of m.flagArt) expect(KNOWN_FLAGS.includes(a.flag) || ledgeFlags.includes(a.flag), a.flag).toBe(true);
  });
  it('gờ có bậc: có đúng một hình bậc hiện khi có cờ gờ, chân ở mép nam bậc nam nhất (ngoài mặt gờ), vẽ sau khối gờ', () => {
    for (const l of region.ledges ?? []) {
      if (!l.steps?.length) continue;
      const south = Math.max(...l.steps.map((st) => st.z + st.d / 2));
      const art = m.flagArt.filter((a) => a.flag === l.flag && a.whenSet && Math.abs(a.z - south) < 1e-9);
      expect(art, l.id).toHaveLength(1);
      expect(ledgeUnder(m.ledges, art[0]!.x, art[0]!.z)).toBeUndefined();
      expect(art[0]!.sortZ).toBeGreaterThan(l.z + l.d / 2);
      // Bậc gắn vào mặt nam của gờ: so sâu với nhân vật như khối gờ (người đứng sát mép gờ không bị bậc che chân).
      expect(art[0]!.ledge, l.id).toBe(l.id);
    }
  });
  it('vật trên gờ (manh mối onLedge) có hình trên đúng mặt gờ đó, chỉ hiện khi có cờ gờ', () => {
    for (const i of region.interactables.filter((x) => x.onLedge !== undefined)) {
      const l = (region.ledges ?? []).find((x) => x.id === i.onLedge)!;
      const art = m.flagArt.filter((a) => a.x === i.x && a.z === i.z);
      expect(art, i.id).toHaveLength(1);
      expect([art[0]!.flag, art[0]!.whenSet]).toEqual([l.flag, true]);
      expect(ledgeUnder(m.ledges, i.x, i.z)?.ledgeId).toBe(l.id);
      // Manh mối có phần thưởng: hình ẩn khi đã nhặt.
      if (i.kind === 'clue') expect(art[0]!.clue, i.id).toBe(i.id);
    }
  });
  it('bảng tên là tên vùng', () => {
    expect(m.hud.name.text).toBe(region.name);
  });
  it('lớp nền và lớp trước đúng cỡ ảnh đã vẽ; mỗi tấm chia đều khung, điểm chân nằm trong khung', () => {
    expect(pngSize(dir, m.layers.nen)).toEqual({ w: m.proj.w, h: m.proj.h });
    expect(pngSize(dir, m.layers.truoc)).toEqual({ w: m.proj.w, h: m.proj.h });
    sheetsOk(dir, m);
  });
  it('ghi nguồn từng tệp (nét Codex nguyên, ghép tạm hay Claude vẽ)', () => {
    for (const s of Object.values(m.sheets)) expect(m.sources[s.file.replace(/\.png$/, '')]).toMatch(/^(codex|ghep-tam|claude)$/);
    expect(m.sources['nen']).toBeDefined();
    expect(m.sources['truoc']).toBeDefined();
  });
  it('có đuốc cháy; mỗi ngọn nằm trong phòng, trên tường hoặc trên hình của đúng vật nó gắn', () => {
    expect(m.flames.length).toBeGreaterThan(5);
    for (const f of m.flames) {
      expect(m.sheets[f.sheet]!.clips['chay']?.loop).toBe(true);
      expect(f.x > 0 && f.x < m.proj.w && f.y > 0 && f.y < m.proj.h).toBe(true);
      expect(f.prop !== undefined).toBe(f.layer === 'vat');
      if (f.prop === undefined) continue;
      const p = m.props.find((x) => x.id === f.prop)!;
      const s = m.sheets[p.sheet]!;
      const foot = toTexel(p, m.proj);
      expect(f.x > foot.x - s.ax && f.x < foot.x - s.ax + s.w && f.y > foot.y - s.ay && f.y < foot.y - s.ay + s.h, f.prop).toBe(true);
    }
  });
  it('không trùng tên tấm với atlas nhân vật', () => {
    for (const name of ACTOR_SHEETS) expect(m.sheets[name], name).toBeUndefined();
  });
});

describe('atlas nhân vật dùng chung (chung/)', () => {
  const a = parseActorManifest(read(ACTOR_DIR));
  it('đủ tấm, đúng cỡ ảnh', () => {
    for (const name of ACTOR_SHEETS) expect(a.sheets[name], name).toBeDefined();
    sheetsOk(ACTOR_DIR, a);
    for (const s of Object.values(a.sheets)) expect(a.sources[s.file.replace(/\.png$/, '')]).toMatch(/^(codex|ghep-tam|claude)$/);
  });
  it('người và pet có đủ dáng hai hướng; nhịp T-150 C (đi 480 ms, chạy 360 ms, pet nảy 600 ms)', () => {
    const total = (name: string, clip: string): number => {
      const c = a.sheets[name]!.clips[clip]!;
      return typeof c.ms === 'number' ? c.ms * c.frames.length : c.ms.reduce((x, y) => x + y, 0);
    };
    for (const side of ['phai', 'trai']) {
      expect(total('nguoi', `di-${side}`)).toBe(480);
      expect(total('nguoi', `chay-${side}`)).toBe(360);
      expect(total('cu-la-ban', `di-${side}`)).toBe(600);
      expect(a.sheets['nguoi']!.clips[`dung-${side}`]).toBeDefined();
      expect(a.sheets['cu-la-ban']!.clips[`dung-${side}`]).toBeDefined();
    }
  });
  it('withActors gộp tấm, đổi đường dẫn tệp theo thư mục; tên tấm trùng là lỗi', () => {
    const room = rooms.find((r) => r.dir === 'cua-re')!.m;
    const merged = withActors(room, a, { room: 'cua-re', actors: ACTOR_DIR });
    expect(merged.layers.nen).toBe('cua-re/nen.png');
    expect(merged.sheets['nguoi']!.file).toBe('chung/nguoi.png');
    expect(merged.sheets['gai-cua']!.file).toBe('cua-re/gai-cua.png');
    expect(merged.props).toEqual(room.props);
    expect(() => withActors({ ...room, sheets: { ...room.sheets, nguoi: room.sheets['gai-cua']! } }, a, { room: 'x', actors: 'y' })).toThrow(/nguoi/);
  });
});

describe('parseRoomManifest, parseActorManifest (test âm)', () => {
  const raw = read('cua-re') as Record<string, unknown>;
  const clone = (): Record<string, unknown> => JSON.parse(JSON.stringify(raw)) as Record<string, unknown>;
  it('báo lỗi kèm tên trường', () => {
    expect(() => parseRoomManifest(null)).toThrow(/manifest/);
    const a = clone();
    (a.proj as Record<string, unknown>).ppmX = 'x';
    expect(() => parseRoomManifest(a)).toThrow(/proj\.ppmX/);
    const b = clone();
    ((b.props as Record<string, unknown>[])[0]!).sheet = 'khong-co';
    expect(() => parseRoomManifest(b)).toThrow(/props\[0\]\.sheet/);
    const d = clone();
    (d.sources as Record<string, unknown>)['nen'] = 'tu-ve';
    expect(() => parseRoomManifest(d)).toThrow(/sources\.nen/);
    const e = clone();
    delete ((e.gates as Record<string, unknown>[])[0]!).sortZ;
    expect(() => parseRoomManifest(e)).toThrow(/gates\[0\]\.sortZ/);
    const f = clone();
    f.flagArt = [{ id: 'x', sheet: 'gai-cua', x: 1, z: 1, sortZ: 1, flag: 'co' }];
    expect(() => parseRoomManifest(f)).toThrow(/flagArt\[0\]\.whenSet/);
    const g = clone();
    g.braziers = [{ id: 'x', sheet: 'gai-cua', glow: null, x: 1, z: 1, sortZ: 1 }];
    expect(() => parseRoomManifest(g)).toThrow(/braziers\[0\]\.sheet "gai-cua" thiếu clip tat/);
    const h = clone();
    h.ledges = [{ ledgeId: 'x', sheet: 'gai-cua', x: 1, z: 1, sortZ: 1, h: 1 }];
    expect(() => parseRoomManifest(h)).toThrow(/ledges\[0\]\.box/);
    const k = clone();
    k.flagArt = [{ id: 'x', sheet: 'gai-cua', x: 1, z: 1, sortZ: 1, flag: 'co', whenSet: true, ledge: 'khong-co' }];
    expect(() => parseRoomManifest(k)).toThrow(/flagArt\[0\]\.ledge "khong-co"/);
    const q = clone();
    q.flagArt = [{ id: 'x', sheet: 'gai-cua', x: 1, z: 1, sortZ: 1, flag: 'co', whenSet: true, clue: 3 }];
    expect(() => parseRoomManifest(q)).toThrow(/flagArt\[0\]\.clue/);
    const flame = (over: Record<string, unknown>): Record<string, unknown> => ({ ...clone(), flames: [{ sheet: 'lua', x: 1, y: 1, layer: 'nen', phaseMs: 0, ...over }] });
    expect(() => parseRoomManifest(flame({}))).not.toThrow();
    expect(() => parseRoomManifest(flame({ sheet: 'gai-cua' }))).toThrow(/flames\[0\]\.sheet "gai-cua" thiếu clip chay/);
    expect(() => parseRoomManifest(flame({ layer: 'tren' }))).toThrow(/flames\[0\]\.layer/);
    expect(() => parseRoomManifest(flame({ layer: 'vat', prop: 'khong-co' }))).toThrow(/flames\[0\]\.prop "khong-co"/);
  });
  it('manifest thiếu các mảng vật có trạng thái thì coi như rỗng', () => {
    const a = clone();
    delete a.ledges;
    delete a.braziers;
    delete a.encounters;
    delete a.flagArt;
    delete a.flames;
    const m = parseRoomManifest(a);
    expect([m.ledges, m.braziers, m.encounters, m.flagArt, m.flames]).toEqual([[], [], [], [], []]);
  });
  it('atlas nhân vật: thiếu tấm bắt buộc hay clip hỏng thì báo lỗi', () => {
    const actors = read(ACTOR_DIR) as Record<string, unknown>;
    const a = JSON.parse(JSON.stringify(actors)) as Record<string, Record<string, unknown>>;
    delete a.sheets!['bong'];
    expect(() => parseActorManifest(a)).toThrow(/sheets\.bong/);
    const c = JSON.parse(JSON.stringify(actors)) as Record<string, Record<string, Record<string, Record<string, Record<string, unknown>>>>>;
    c.sheets!['nguoi']!.clips!['di-phai']!.ms = [1];
    expect(() => parseActorManifest(c)).toThrow(/clips\.di-phai\.ms/);
  });
});

// Review bước 2: một manifest sai (khi T-162 thay asset) không được làm game dừng khởi động. Phòng hỏng bị bỏ khỏi danh
// mục (phòng đó vẽ bằng cảnh 3D), các phòng khác vẫn có cảnh 2D.
describe('atlasCatalog: manifest sai thì bỏ riêng phòng đó, không ném lỗi', () => {
  const all = (): Array<[string, unknown]> => [[ACTOR_DIR, read(ACTOR_DIR)], ...roomDirs.map((d): [string, unknown] => [d, read(d)])];
  it('đủ phòng, không lỗi; manifest đã gộp nhân vật', () => {
    const c = atlasCatalog(all(), ACTOR_DIR);
    expect(c.errors).toEqual([]);
    expect(c.rooms.map((r) => r.dir).sort()).toEqual([...roomDirs].sort());
    for (const r of c.rooms) {
      expect(r.manifest.sheets['nguoi']?.file).toBe(`${ACTOR_DIR}/nguoi.png`);
      expect(r.manifest.layers.nen).toBe(`${r.dir}/nen.png`);
    }
  });
  it('một phòng sai: bỏ phòng đó, ghi lỗi kèm thư mục và trường; phòng khác giữ nguyên', () => {
    const raw = all().map(([d, m]): [string, unknown] => [d, d === 'loi-gai' ? { ...(m as object), proj: null } : m]);
    const c = atlasCatalog(raw, ACTOR_DIR);
    expect(c.rooms.map((r) => r.dir)).not.toContain('loi-gai');
    expect(c.rooms).toHaveLength(roomDirs.length - 1);
    expect(c.errors).toHaveLength(1);
    expect(c.errors[0]).toMatch(/^loi-gai: .*proj/);
  });
  it('không phải object, hay trùng phòng với thư mục khác: bỏ, không ném', () => {
    const raw = [...all(), ['ban-sao', read('cua-re')] as [string, unknown], ['hong', 'x'] as [string, unknown]];
    const c = atlasCatalog(raw, ACTOR_DIR);
    expect(c.rooms).toHaveLength(roomDirs.length);
    expect(c.errors.some((e) => /^ban-sao: phòng hrg-1-cua-re đã có atlas ở cua-re/.test(e))).toBe(true);
    expect(c.errors.some((e) => e.startsWith('hong: '))).toBe(true);
  });
  it('atlas nhân vật thiếu hay sai: không phòng nào có cảnh 2D, ghi một lỗi', () => {
    const rooms = all().filter(([d]) => d !== ACTOR_DIR);
    const missing = atlasCatalog(rooms, ACTOR_DIR);
    expect(missing.rooms).toEqual([]);
    expect(missing.errors).toEqual([`${ACTOR_DIR}: thiếu atlas nhân vật ${ACTOR_DIR}/manifest.json`]);
    const broken = atlasCatalog([[ACTOR_DIR, { id: 'chung', sheets: {} }], ...rooms], ACTOR_DIR);
    expect(broken.rooms).toEqual([]);
    expect(broken.errors).toHaveLength(1);
    expect(broken.errors[0]).toMatch(/^chung: .*sources|^chung: .*sheets/);
  });
});
