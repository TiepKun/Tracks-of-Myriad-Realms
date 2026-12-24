import { DUNGEONS } from '../core/data/dungeons';
import { roomOf } from '../core/state/dungeon';
import { heroOutfit } from '../core/state/outfit';
import type { PersistentState } from '../core/state/types';
import { inputToDir } from '../core/world/move';
import type { MoveInput, Vec2 } from '../core/world/move';
import type { RegionDef } from '../core/world/region';
import { roomStateOf } from './room-state';
import type { RoomState } from './room-state';
import { actor, advance, MOVED } from './room-walk';
import type { ActorView, RoomFrame } from './room-walk';

// T-153. Phần không render của chế độ phòng pixel 2D trong game chính: khi vùng hiện tại là phòng hang có atlas pixel,
// cảnh vẽ bằng Canvas 2D (RoomView2D) thay cho RegionScene 3D. Luật không đổi: chỗ đứng, va chạm, pet đi theo, gợi ý và
// lệnh vẫn do main.ts chạy như mọi vùng (stepHero, FollowTrail, findInteractable, dispatch). Module này chỉ đọc kết quả
// mỗi tick và dựng `RoomFrame` cho renderer: dáng đi theo quãng đã đi thật, hướng nhìn theo phím (đẩy vào vách vẫn quay
// mặt), đồng hồ khung, trạng thái phòng theo luật hang (`roomStateOf`). Không DOM, không engine, không đồng hồ thật.

/** `?hang3d=1`: phòng hang vẽ lại bằng cảnh 3D cũ (so sánh, hoặc khi cảnh 2D lỗi). */
export function pixelRoomsDisabled(search: string): boolean {
  return new URLSearchParams(search).get('hang3d') === '1';
}

/** Vùng `regionId` là một phòng của hang (dữ liệu dungeon): chỉ phòng hang mới vẽ bằng cảnh pixel 2D, khi có atlas. */
export function isCaveRoom(regionId: string): boolean {
  return roomOf(regionId, DUNGEONS) !== undefined;
}

/**
 * Camera 2D không xoay: phím theo màn hình chính là hướng thế giới (lên = −z, phải = +x), tức yaw 0 của
 * `screenToWorldDir`. Cảnh 3D dùng yaw của camera.
 */
export const PIXEL_ROOM_YAW = 0;

/** Hướng xuất hiện (rad, mũi ở +z) sang hướng sprite 2D: nhìn phải khi sin ≥ 0 (nhìn thẳng bắc/nam thì nhìn phải). */
export const faceRightOf = (facing: number): boolean => Math.sin(facing) >= -1e-6;

/** Kết quả một tick của game chính mà cảnh 2D cần (chỉ đọc). */
export interface PixelRoomInput {
  /** Chỗ đứng của Nhà Chinh Phục sau bước luật của tick này. */
  hero: Vec2;
  /** Độ cao đang hiển thị (mặt gờ đá, bậc), cùng giá trị cảnh 3D dùng. */
  heroY: number;
  /** Phím di chuyển đang giữ khi người chơi tự đi lại được; null khi màn khác hoặc trận đang chặn. */
  keys: MoveInput | null;
  running: boolean;
  /** Pet đi theo đang hiện (vị trí trên vệt đi theo, độ cao, loài), hoặc null. */
  pet: { x: number; z: number; y: number; speciesId: string } | null;
  /** Trạng thái bền hiện tại: tiến trình hang, cờ, thân và bộ đang mặc. Null trước khi có phiên. */
  persistent: PersistentState | null;
}

/** Khung phòng cho renderer theo từng tick của game chính, trong một lần ở một phòng. */
export class PixelRoomFrames {
  private heroA: ActorView;
  private petA: ActorView | null = null;
  private clock = 0;
  private cached: { p: PersistentState; s: RoomState } | null = null;

  constructor(
    readonly region: RegionDef,
    hero: Vec2,
    heroY: number,
    facing: number,
  ) {
    this.heroA = actor(hero, heroY, faceRightOf(facing));
  }

  /** Đồng hồ khung (ms): tổng dt các tick từ lúc vào phòng. */
  get clockMs(): number {
    return this.clock;
  }

  next(i: PixelRoomInput, dtMs: number): RoomFrame {
    const dt = Math.max(0, dtMs);
    this.clock += dt;
    const before = this.heroA;
    const moved = Math.hypot(i.hero.x - before.x, i.hero.z - before.z) > MOVED;
    const dx = i.keys ? inputToDir(i.keys).x : 0;
    this.heroA = advance(before, i.hero, i.heroY, moved, moved && i.running, dx, dt);
    if (!i.pet) this.petA = null;
    else if (!this.petA) this.petA = actor(i.pet, i.pet.y, this.heroA.faceRight);
    else {
      const pdx = i.pet.x - this.petA.x;
      const pdz = i.pet.z - this.petA.z;
      const petMoved = Math.hypot(pdx, pdz) > MOVED;
      // Như RoomWalk: chỉ quay mặt khi đi ngang rõ, đi gần thẳng bắc/nam thì giữ hướng cũ (tránh lật qua lật lại).
      this.petA = advance(this.petA, i.pet, i.pet.y, petMoved, false, Math.abs(pdx) > Math.abs(pdz) * 0.25 ? pdx : 0, dt);
    }
    const p = i.persistent;
    const frame: RoomFrame = { ...this.roomState(p), hero: { ...this.heroA }, pet: this.petA ? { ...this.petA } : null, timeMs: this.clock };
    if (p?.hero) frame.heroLook = { body: p.hero.body, outfit: heroOutfit(p.hero) };
    if (i.pet) frame.petSpecies = i.pet.speciesId;
    return frame;
  }

  /** Trạng thái phòng theo luật hang; tính lại khi trạng thái bền đổi (session thay đối tượng mỗi lệnh được áp). */
  private roomState(p: PersistentState | null): RoomState {
    if (!p) return { lockedGates: [], clearedEncounters: [], litBraziers: [], flags: [], claimedClues: [] };
    if (this.cached?.p !== p) this.cached = { p, s: roomStateOf(this.region, p) };
    return this.cached.s;
  }
}
