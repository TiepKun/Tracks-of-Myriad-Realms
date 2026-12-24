import { describe, expect, it } from 'vitest';
import { DUNGEON_HANG_RE_GAI, ROOM_HRG_CUA_RE, ROOM_HRG_LOI_GAI } from '../../src/core/data/dungeons';
import { HRG_LOI_GAI } from '../../src/core/data/regions/hang-re-gai';
import { createInitialState } from '../../src/core/state/initial';
import type { PersistentState } from '../../src/core/state/types';
import type { MoveInput } from '../../src/core/world/move';
import { faceRightOf, isCaveRoom, PixelRoomFrames, pixelRoomsDisabled } from '../../src/game/pixel-room-mode';
import type { PixelRoomInput } from '../../src/game/pixel-room-mode';

// T-153. Khung phòng 2D dựng từ kết quả tick của game chính (luật ở main.ts: stepHero, FollowTrail).

const NO_KEYS: MoveInput = { up: false, down: false, left: false, right: false };
const persistent = (p: Partial<PersistentState> = {}): PersistentState => ({ ...createInitialState().persistent, ...p });
const inLoiGai = (lit: boolean): PersistentState => persistent({
  hero: { body: 'nu', calling: 'do-dau', outfit: 'non-tan-rung' },
  dungeons: { [DUNGEON_HANG_RE_GAI]: { clearedRooms: [ROOM_HRG_CUA_RE], activeBrazier: null, litBraziers: lit ? [ROOM_HRG_LOI_GAI] : [], bossDefeated: false } },
});
const input = (o: Partial<PixelRoomInput>): PixelRoomInput => ({ hero: { x: 10, z: 21 }, heroY: 0, keys: NO_KEYS, running: false, pet: null, persistent: null, ...o });

describe('chọn cảnh 2D', () => {
  it('chỉ phòng của hang; ?hang3d=1 tắt', () => {
    expect(isCaveRoom('hrg-1-cua-re')).toBe(true);
    expect(isCaveRoom('hrg-5-long-re')).toBe(true);
    expect(isCaveRoom('loi-re')).toBe(false);
    expect(isCaveRoom('tram-giao-gioi')).toBe(false);
    expect(pixelRoomsDisabled('?e2e=1&hang3d=1')).toBe(true);
    expect(pixelRoomsDisabled('?hang3d=0')).toBe(false);
    expect(pixelRoomsDisabled('')).toBe(false);
  });
  it('hướng xuất hiện sang hướng sprite: nam/bắc nhìn phải, tây nhìn trái', () => {
    expect(faceRightOf(Math.PI)).toBe(true);
    expect(faceRightOf(0)).toBe(true);
    expect(faceRightOf(Math.PI / 2)).toBe(true);
    expect(faceRightOf(-Math.PI / 2)).toBe(false);
  });
});

describe('PixelRoomFrames', () => {
  it('dáng theo quãng đã đi thật, hướng theo phím (đẩy vào vách vẫn quay mặt), đồng hồ cộng dồn', () => {
    const f = new PixelRoomFrames(HRG_LOI_GAI, { x: 10, z: 21 }, 0, Math.PI);
    let fr = f.next(input({}), 16);
    expect(fr.hero).toMatchObject({ x: 10, z: 21, moving: false, faceRight: true, animMs: 16 });
    // Giữ A nhưng chỗ đứng không đổi (vách): quay trái, vẫn đứng.
    fr = f.next(input({ keys: { ...NO_KEYS, left: true } }), 16);
    expect(fr.hero).toMatchObject({ moving: false, faceRight: false });
    // Đi thật (main đã dời chỗ đứng) và giữ Shift: dáng chạy, đồng hồ dáng đặt lại.
    fr = f.next(input({ hero: { x: 9.9, z: 21 }, keys: { ...NO_KEYS, left: true }, running: true }), 16);
    expect(fr.hero).toMatchObject({ x: 9.9, moving: true, running: true, faceRight: false, animMs: 0 });
    fr = f.next(input({ hero: { x: 9.8, z: 21 }, keys: { ...NO_KEYS, left: true }, running: true }), 16);
    expect(fr.hero.animMs).toBe(16);
    expect(fr.timeMs).toBe(64);
    // Màn khác chặn (keys null): không quay theo phím.
    fr = f.next(input({ hero: { x: 9.8, z: 21 }, keys: null }), 16);
    expect(fr.hero).toMatchObject({ moving: false, faceRight: false });
  });

  it('pet đi theo: hiện ở vị trí vệt, quay theo hướng đi ngang rõ, mất khi thu pet', () => {
    const f = new PixelRoomFrames(HRG_LOI_GAI, { x: 10, z: 21 }, 0, Math.PI);
    let fr = f.next(input({ pet: { x: 10, z: 21, y: 0, speciesId: 'cu-la-ban' } }), 16);
    expect(fr.pet).toMatchObject({ x: 10, z: 21, moving: false, faceRight: true });
    expect(fr.petSpecies).toBe('cu-la-ban');
    fr = f.next(input({ pet: { x: 9.9, z: 21, y: 0, speciesId: 'cu-la-ban' } }), 16);
    expect(fr.pet).toMatchObject({ moving: true, faceRight: false });
    // Đi gần thẳng bắc: giữ hướng cũ.
    fr = f.next(input({ pet: { x: 9.91, z: 20.8, y: 0, speciesId: 'cu-la-ban' } }), 16);
    expect(fr.pet?.faceRight).toBe(false);
    fr = f.next(input({ pet: null }), 16);
    expect(fr.pet).toBeNull();
    expect(fr.petSpecies).toBeUndefined();
  });

  it('trạng thái phòng theo luật hang, thân và bộ đang mặc theo bản lưu; tính lại khi trạng thái bền đổi', () => {
    const f = new PixelRoomFrames(HRG_LOI_GAI, { x: 10, z: 21 }, 0, Math.PI);
    const p1 = inLoiGai(false);
    const a = f.next(input({ persistent: p1 }), 16);
    expect(a).toMatchObject({ lockedGates: ['cua-hrg-3'], clearedEncounters: [], litBraziers: [] });
    expect(a.heroLook).toEqual({ body: 'nu', outfit: 'non-tan-rung' });
    const b = f.next(input({ persistent: p1 }), 16);
    expect(b.lockedGates).toBe(a.lockedGates); // cùng trạng thái bền: dùng lại kết quả
    const c = f.next(input({ persistent: inLoiGai(true) }), 16);
    expect(c.litBraziers).toEqual(['dai-lua-tinh-1']);
    expect(f.next(input({}), 16)).toMatchObject({ lockedGates: [], litBraziers: [], flags: [] });
  });
});
