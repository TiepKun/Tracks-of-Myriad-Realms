import type { MoveInput, Vec2 } from '../core/world/move';

const MAP: Record<string, keyof MoveInput> = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

/**
 * T-109. Đổi hướng phím theo màn hình sang hướng thế giới, theo yaw camera (rad).
 * `screen` là kết quả `inputToDir` (x: phải +, z: xuống màn +). Yaw 0 giữ nguyên; độ dài giữ nguyên nên đi chéo vẫn chuẩn hóa.
 * Camera ở hướng `back = (sin yaw, cos yaw)`: phải màn = (cos, -sin), xuống màn = back.
 */
export function screenToWorldDir(screen: Vec2, yaw: number): Vec2 {
  if (screen.x === 0 && screen.z === 0) return { x: 0, z: 0 };
  const s = Math.sin(yaw);
  const c = Math.cos(yaw);
  return { x: screen.x * c + screen.z * s, z: -screen.x * s + screen.z * c };
}

// Đặt ở render/ (không phải platform/) vì src/platform đang do T-018 sử dụng; chỉ đọc phím,
// không chạm lưu trữ. Dùng e.code nên không phụ thuộc bố cục bàn phím.
export class KeyInput {
  private readonly state: MoveInput = { up: false, down: false, left: false, right: false };
  private readonly shifts = new Set<string>();

  constructor(private readonly target: Window = window) {
    target.addEventListener('keydown', this.down);
    target.addEventListener('keyup', this.up);
    target.addEventListener('blur', this.clear);
  }

  read(): MoveInput {
    return { ...this.state };
  }

  /** T-152. Đang giữ Shift (chạy). Không chặn mặc định để Shift+Tab trong trận vẫn hoạt động. */
  running(): boolean {
    return this.shifts.size > 0;
  }

  private readonly down = (e: KeyboardEvent): void => {
    // Cờ shiftKey là nguồn sự thật: hệ điều hành có thể không gửi keyup cho Shift nhả trước (giữ hai Shift).
    if (e.shiftKey === false) this.shifts.clear();
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.shifts.add(e.code);
    const k = MAP[e.code];
    if (k) {
      this.state[k] = true;
      e.preventDefault();
    }
  };
  private readonly up = (e: KeyboardEvent): void => {
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.shifts.delete(e.code);
    if (e.shiftKey === false) this.shifts.clear();
    const k = MAP[e.code];
    if (k) this.state[k] = false;
  };
  private readonly clear = (): void => {
    this.state.up = this.state.down = this.state.left = this.state.right = false;
    this.shifts.clear();
  };

  dispose(): void {
    this.target.removeEventListener('keydown', this.down);
    this.target.removeEventListener('keyup', this.up);
    this.target.removeEventListener('blur', this.clear);
  }
}
