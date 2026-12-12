import { Quaternion, Vector3 } from 'three';
import type { Group } from 'three';
import { isStill } from './still';
import { motionFrameAt, motionTotalMs, poseAt, rigKindOf } from './motion-defs';
import type { MotionAction, MotionPose, OneShotAction, RigKind, UnitPose } from './motion-defs';

// T-124. Bộ chạy khung chuyển động T-104 B trên mô hình 3D. Chỉ hiển thị.
// `act` là nhóm bọc ngoài cả mô hình (trên cả `bob` và `body`): dịch/ngả/co theo tư thế khung, không đụng pose đi bộ.
// Chi (tay, vỏ, râu) là các nhóm đã gộp mesh (mergeUnits): chỉ xoay/dịch/co theo nhóm, không thêm mesh nên giữ ngân sách lượt vẽ.
// Không có động tác một lần và không bật idle thì không chạm gì (đứng yên đúng tư thế nghỉ, khóa pixel giữ nguyên).

const AXIS = new Vector3();
const FACE = new Vector3();
const QP = new Quaternion();
const QR = new Quaternion();

interface UnitBase {
  g: Group;
  y: number;
}

export class MotionRig {
  private readonly kind: RigKind;
  private action: OneShotAction | null = null;
  private t = 0;
  private idleT = 0;
  private touchedUnits: UnitBase[] = [];
  private readonly units = new Map<string, UnitBase>();
  /** Bật nhún nhẹ khi đứng yên (nhân vật, pet đi theo). Tắt khi cờ still. */
  idleBob = false;

  constructor(
    private readonly act: Group,
    kindId: string,
  ) {
    this.kind = rigKindOf(kindId);
  }

  /** Gọi sau khi dựng xong mô hình và đã đặt tư thế nghỉ (lấy vị trí nghỉ của từng chi làm gốc). */
  setUnits(units: Readonly<Record<string, Group>> | undefined): void {
    this.units.clear();
    for (const [k, g] of Object.entries(units ?? {})) this.units.set(k, { g, y: g.position.y });
  }

  /** Bắt đầu một động tác một lần. */
  play(a: OneShotAction): void {
    this.action = a;
    this.t = 0;
  }

  /** Đặt thẳng khung cuối của động tác (ví dụ pet vào sân đã gục sẵn). */
  settle(a: OneShotAction): void {
    this.action = a;
    this.t = motionTotalMs(a);
  }

  /** Bỏ động tác đang chạy/giữ (hồi sinh, đổi thân). */
  clear(): void {
    this.action = null;
    this.t = 0;
  }

  get current(): OneShotAction | null {
    return this.action;
  }

  /** ms đã chạy của động tác hiện tại (0 khi không có). */
  get elapsedMs(): number {
    return this.action ? this.t : 0;
  }

  /** Còn đang chạy một động tác chưa tới khung cuối (động tác giữ khung cuối như Gục không tính khi đã xong). */
  get running(): boolean {
    return this.action !== null && !motionFrameAt(this.action, this.t).done;
  }

  tick(dtMs: number): void {
    if (this.action) {
      this.t += Math.max(0, dtMs);
      // Động tác một lần xong thì trả về nghỉ; riêng Gục giữ khung cuối tới khi bị bỏ.
      if (this.action !== 'guc' && motionFrameAt(this.action, this.t).done) this.action = null;
    }
  }

  /** Gọi trước khi chạy pose đi bộ: đưa các chi đã bị tư thế khung chỉnh về nghỉ. */
  begin(): void {
    for (const u of this.touchedUnits) {
      u.g.rotation.set(0, 0, 0);
      u.g.scale.set(1, 1, 1);
      u.g.position.y = u.y;
    }
    this.touchedUnits.length = 0;
  }

  /** Gọi sau pose đi bộ: áp tư thế khung hiện tại lên `act` và các chi. */
  apply(facing: number, dtMs: number, moving: boolean): void {
    let pose: MotionPose | null = null;
    if (this.action) pose = poseAt(this.kind, this.action, this.t);
    else if (this.idleBob && !isStill() && !moving) {
      this.idleT += dtMs;
      pose = poseAt(this.kind, 'idle', this.idleT);
    } else this.idleT = 0;
    const a = this.act;
    if (!pose) {
      a.position.set(0, 0, 0);
      a.quaternion.identity();
      a.scale.set(1, 1, 1);
      return;
    }
    const sin = Math.sin(facing);
    const cos = Math.cos(facing);
    const fwd = pose.fwd ?? 0;
    a.position.set(sin * fwd, pose.y ?? 0, cos * fwd);
    // Ngả tới trước quanh trục ngang vuông góc hướng nhìn (A x F = -Y), nghiêng quanh chính hướng nhìn.
    AXIS.set(cos, 0, -sin);
    FACE.set(sin, 0, cos);
    QP.setFromAxisAngle(AXIS, pose.pitch ?? 0);
    QR.setFromAxisAngle(FACE, pose.roll ?? 0);
    a.quaternion.copy(QR).multiply(QP);
    const sh = pose.sh ?? 1;
    a.scale.set(sh, pose.sy ?? 1, sh);
    if (pose.units) {
      for (const [k, up] of Object.entries(pose.units)) this.applyUnit(k, up);
    }
  }

  private applyUnit(k: string, up: UnitPose): void {
    const u = this.units.get(k);
    if (!u) return;
    u.g.rotation.x = up.rx ?? 0;
    u.g.rotation.z = up.rz ?? 0;
    u.g.scale.y = up.sy ?? 1;
    u.g.position.y = u.y + (up.dy ?? 0);
    this.touchedUnits.push(u);
  }
}

export type { MotionAction };
