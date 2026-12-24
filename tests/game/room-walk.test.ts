import { describe, expect, it } from 'vitest';
import { SPAWN_TU_SAU, SPAWN_VAO } from '../../src/core/data/dungeons';
import { FLAG_BAC_THEM_RE } from '../../src/core/data/flags';
import { HRG_CUA_RE, HRG_THEM_RE } from '../../src/core/data/regions/hang-re-gai';
import { HERO_RADIUS } from '../../src/core/world/move';
import type { MoveInput } from '../../src/core/world/move';
import type { Collider } from '../../src/core/world/region';
import { FOLLOWER_RADIUS } from '../../src/game/follow';
import { HERO_RUN_SPEED, HERO_WALK_SPEED, RoomWalk } from '../../src/game/room-walk';

// T-153. Đi lại trong phòng mẫu Cửa Rễ: va chạm đọc từ collider của vùng thật, pet theo sau, dáng và hướng cho sprite 2D.

const NONE: MoveInput = { up: false, down: false, left: false, right: false };
const hold = (w: RoomWalk, keys: Partial<MoveInput>, ms: number, running = false): void => {
  for (let t = 0; t < ms; t += 16) w.step({ ...NONE, ...keys }, running, 16);
};

/** Khoảng cách từ tâm (x, z) tới vật cản (âm = bên trong). */
function gap(c: Collider, x: number, z: number): number {
  if (c.kind === 'circle') return Math.hypot(x - c.x, z - c.z) - c.r;
  const dx = Math.max(Math.abs(x - c.x) - c.w / 2, 0);
  const dz = Math.max(Math.abs(z - c.z) - c.d / 2, 0);
  return Math.hypot(dx, dz) || -Math.min(c.w / 2 - Math.abs(x - c.x), c.d / 2 - Math.abs(z - c.z));
}
const clearOf = (x: number, z: number, r: number): boolean => HRG_CUA_RE.colliders.every((c) => gap(c, x, z) >= r - 1e-6);

describe('RoomWalk trong Cửa Rễ', () => {
  it('xuất hiện ở điểm vào thật, pet đứng sau lưng (phía nam, vì người nhìn lên bắc)', () => {
    const w = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    const s = HRG_CUA_RE.spawns[SPAWN_VAO]!;
    expect(w.hero.x).toBeCloseTo(s.x, 6);
    expect(w.hero.z).toBeCloseTo(s.z, 6);
    expect(w.hero.moving).toBe(false);
    expect(w.pet!.z).toBeGreaterThan(w.hero.z + 1);
    expect(new RoomWalk(HRG_CUA_RE, SPAWN_TU_SAU).hero.z).toBeCloseTo(HRG_CUA_RE.spawns[SPAWN_TU_SAU]!.z, 6);
    expect(() => new RoomWalk(HRG_CUA_RE, 'khong-co')).toThrow(/khong-co/);
    expect(new RoomWalk(HRG_CUA_RE, SPAWN_VAO, [], false).pet).toBeNull();
  });
  it('đi sang trái vào khối vách rễ tây (hộp x 1..4) thì dừng ở mép, không xuyên', () => {
    const w = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    w.place(6, 15);
    hold(w, { left: true }, 2000);
    expect(w.hero.x).toBeCloseTo(4 + HERO_RADIUS, 3);
    expect(w.hero.moving).toBe(false); // đẩy vào tường: đứng yên
    expect(w.hero.faceRight).toBe(false); // nhưng vẫn quay mặt theo phím
  });
  it('đi lên bắc thì dừng ở mép vùng (chân vách bắc), không đi vào gốc rễ', () => {
    const w = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    w.place(10, 3);
    hold(w, { up: true }, 1500);
    expect(w.hero.z).toBeCloseTo(HERO_RADIUS, 3);
    w.place(5.5, 1);
    hold(w, { down: true }, 1500);
    expect(w.hero.z).toBeLessThanOrEqual(6 - 1.4 - HERO_RADIUS + 1e-3);
  });
  it('Shift chạy nhanh hơn đi, đúng tốc độ game chính', () => {
    const a = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    const b = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    a.place(10, 20);
    b.place(10, 20);
    hold(a, { up: true }, 800);
    hold(b, { up: true }, 800, true);
    expect(20 - a.hero.z).toBeCloseTo((HERO_WALK_SPEED * 800) / 1000, 1);
    expect(20 - b.hero.z).toBeCloseTo((HERO_RUN_SPEED * 800) / 1000, 1);
    expect(b.hero.running).toBe(true);
    expect(a.hero.running).toBe(false);
  });
  it('dáng và đồng hồ hoạt ảnh: đặt lại khi đổi giữa đứng và đi', () => {
    const w = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    hold(w, { right: true }, 320);
    expect(w.hero).toMatchObject({ moving: true, faceRight: true });
    expect(w.hero.animMs).toBe(320 - 16); // bước đầu đổi dáng: đồng hồ bắt đầu từ 0
    w.step(NONE, false, 16);
    expect(w.hero).toMatchObject({ moving: false, animMs: 0 });
  });
  it('pet theo sau cả quãng đường dài mà không đi vào vật cản nào', () => {
    const w = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    const path: [Partial<MoveInput>, number][] = [[{ up: true }, 1600], [{ left: true }, 900], [{ up: true }, 1800], [{ right: true, up: true }, 1200], [{ right: true }, 1400], [{ down: true }, 2600]];
    for (const [keys, ms] of path) {
      for (let t = 0; t < ms; t += 16) {
        w.step({ ...NONE, ...keys }, false, 16);
        expect(clearOf(w.hero.x, w.hero.z, HERO_RADIUS)).toBe(true);
        expect(clearOf(w.pet!.x, w.pet!.z, FOLLOWER_RADIUS)).toBe(true);
      }
    }
    // Dừng lại thì pet về sát sau lưng.
    hold(w, {}, 1500);
    expect(Math.hypot(w.pet!.x - w.hero.x, w.pet!.z - w.hero.z)).toBeLessThan(2.2);
    expect(w.pet!.moving).toBe(false);
  });
});

describe('RoomWalk: đồng hồ khung và độ cao chỗ đứng', () => {
  it('đồng hồ cộng dồn thời gian các bước (tất định), độ cao 0 trên sàn', () => {
    const w = new RoomWalk(HRG_CUA_RE, SPAWN_VAO);
    expect(w.clockMs).toBe(0);
    hold(w, { up: true }, 320);
    expect(w.clockMs).toBe(320);
    expect(w.hero.y).toBe(0);
    expect(w.pet!.y).toBe(0);
  });
  it('Thềm Rễ: chưa dựng bậc thì gờ chặn, không lên được; có cờ bậc thì đi lên bậc rồi đứng trên mặt gờ cao 0,9 m', () => {
    const shut = new RoomWalk(HRG_THEM_RE, SPAWN_VAO);
    shut.place(19, 13.4);
    hold(shut, { up: true }, 1500);
    expect(shut.hero.z).toBeGreaterThan(11);
    expect(shut.hero.y).toBe(0);

    const open = new RoomWalk(HRG_THEM_RE, SPAWN_VAO);
    open.setFlags([FLAG_BAC_THEM_RE]);
    open.place(19, 13.4);
    hold(open, { up: true }, 300);
    expect(open.hero.z).toBeLessThan(12.4);
    expect(open.hero.z).toBeGreaterThan(11);
    expect(open.hero.y).toBeGreaterThan(0);
    expect(open.hero.y).toBeLessThan(0.9);
    hold(open, { up: true }, 1500);
    expect(open.hero.z).toBeLessThan(11);
    expect(open.hero.y).toBeCloseTo(0.9, 9);
  });
});
