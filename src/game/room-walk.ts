import { HERO_RADIUS, HERO_RUN_SPEED, HERO_WALK_SPEED, inputToDir, stepHero } from '../core/world/move';
import type { MoveInput, Vec2 } from '../core/world/move';
import type { RegionDef } from '../core/world/region';
import { FOLLOW_GAP, FOLLOWER_RADIUS, FollowTrail } from './follow';

// T-153. Đi lại trong một vùng cho cảnh pixel 2D: Nhà Chinh Phục theo phím (WASD/mũi tên, Shift chạy), một pet đi theo.
// Logic thuần, tất định theo dt, không DOM và không engine. Va chạm là `stepHero` của core trên collider của vùng
// thật (cùng hàm game chính dùng), pet theo vệt bằng `FollowTrail`. Camera 2D không xoay nên hướng phím theo màn hình
// chính là hướng thế giới (lên = −z, phải = +x), như `screenToWorldDir` với yaw 0.

/** Cùng tốc độ với cảnh 3D (hằng số ở core/world/move.ts): đi 5 m/s, giữ Shift chạy 7 m/s. */
export { HERO_RUN_SPEED, HERO_WALK_SPEED };
const MOVED = 1e-4;

/** Phần trạng thái lớp hiển thị cần để vẽ một nhân vật (chỉ đọc). */
export interface ActorView {
  x: number;
  z: number;
  /** Sprite 2D chỉ có hai hướng: nhìn phải hoặc nhìn trái (lật ngang). */
  faceRight: boolean;
  moving: boolean;
  running: boolean;
  /** Thời gian (ms) của dáng hiện tại, đặt lại khi đổi giữa đứng và đi. */
  animMs: number;
}

/** Một khung cảnh phòng cho renderer: người, pet đi theo, cổng đang bị gai chặn. */
export interface RoomFrame {
  hero: ActorView;
  pet: ActorView | null;
  lockedGates: readonly string[];
}

const actor = (p: Vec2, faceRight: boolean): ActorView => ({ x: p.x, z: p.z, faceRight, moving: false, running: false, animMs: 0 });

function advance(a: ActorView, next: Vec2, moving: boolean, running: boolean, dx: number, dtMs: number): ActorView {
  const sameGait = a.moving === moving && a.running === running;
  return {
    x: next.x,
    z: next.z,
    faceRight: dx > MOVED ? true : dx < -MOVED ? false : a.faceRight,
    moving,
    running,
    animMs: sameGait ? a.animMs + dtMs : 0,
  };
}

export class RoomWalk {
  private heroState: ActorView;
  private petState: ActorView | null;
  private readonly trail: FollowTrail;

  constructor(
    readonly region: RegionDef,
    spawnId: string,
    private readonly flags: readonly string[] = [],
    withPet = true,
  ) {
    const spawn = region.spawns[spawnId];
    if (!spawn) throw new Error(`Vùng ${region.id} không có điểm xuất hiện ${spawnId}`);
    const at = this.resolve({ x: spawn.x, z: spawn.z });
    // Hướng xuất hiện (rad, mũi ở +z): nhìn sang phải nếu sin > 0; nhìn thẳng bắc/nam thì mặc định nhìn phải.
    const right = Math.sin(spawn.facing) >= -1e-6;
    this.heroState = actor(at, right);
    this.trail = new FollowTrail(at);
    this.petState = null;
    if (withPet) this.seatPet(at, spawn.facing, right);
  }

  /** Pet đứng sau lưng người một khoảng FOLLOW_GAP (ngược hướng nhìn), vệt đi theo nối từ đó tới người. */
  private seatPet(at: Vec2, facing: number, right: boolean): void {
    const behind = this.resolve({ x: at.x - Math.sin(facing) * FOLLOW_GAP, z: at.z - Math.cos(facing) * FOLLOW_GAP }, FOLLOWER_RADIUS);
    this.trail.reset(behind);
    this.trail.update(at, 0, this.region, this.flags);
    this.petState = actor(this.trail.position, right);
  }

  get hero(): ActorView {
    return { ...this.heroState };
  }

  get pet(): ActorView | null {
    return this.petState ? { ...this.petState } : null;
  }

  /** Đặt người (và pet ngay sau lưng) ở điểm (x, z), đã đẩy khỏi vật cản. Dùng cho trang dev và test. */
  place(x: number, z: number, faceRight = this.heroState.faceRight): void {
    const at = this.resolve({ x, z });
    this.heroState = actor(at, faceRight);
    this.trail.reset(at);
    // Pet đứng phía sau theo hướng nhìn ngang (người nhìn phải thì pet ở bên trái).
    if (this.petState) this.seatPet(at, faceRight ? Math.PI / 2 : -Math.PI / 2, faceRight);
  }

  /** Đặt riêng pet (sau `place`), ví dụ để chụp ảnh. Vệt đi theo bắt đầu lại từ người. */
  placePet(x: number, z: number, faceRight = this.heroState.faceRight): void {
    if (!this.petState) return;
    const at = this.resolve({ x, z }, FOLLOWER_RADIUS);
    this.trail.reset(at);
    this.trail.update(this.heroState, 0, this.region, this.flags);
    this.petState = actor(this.trail.position, faceRight);
  }

  step(input: MoveInput, running: boolean, dtMs: number): void {
    const dir = inputToDir(input);
    const before = this.heroState;
    const next = stepHero(before, dir, running ? HERO_RUN_SPEED : HERO_WALK_SPEED, dtMs, this.region, HERO_RADIUS, this.flags);
    const moved = Math.hypot(next.x - before.x, next.z - before.z) > MOVED;
    // Hướng nhìn theo phím (đẩy vào tường vẫn quay mặt), dáng theo quãng đã đi thật.
    this.heroState = advance(before, next, moved, moved && running, dir.x, dtMs);
    if (!this.petState) return;
    const pb = this.trail.position;
    this.trail.update(next, dtMs, this.region, this.flags);
    const pn = this.trail.position;
    const dx = pn.x - pb.x;
    const dz = pn.z - pb.z;
    const petMoved = Math.hypot(dx, dz) > MOVED;
    // Chỉ quay mặt khi đi ngang rõ (đi gần thẳng bắc/nam thì giữ hướng cũ, tránh lật qua lật lại).
    this.petState = advance(this.petState, pn, petMoved, false, Math.abs(dx) > Math.abs(dz) * 0.25 ? dx : 0, dtMs);
  }

  private resolve(p: Vec2, radius = HERO_RADIUS): Vec2 {
    // Bước rất nhỏ theo trục x để `stepHero` đẩy điểm khỏi vật cản (dist > 0 thì mới chạy phần giải va chạm).
    return stepHero(p, { x: 1, z: 0 }, 1e-6, 1, this.region, radius, this.flags);
  }
}
