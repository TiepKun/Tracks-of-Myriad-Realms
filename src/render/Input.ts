import type { MoveInput } from '../core/world/move';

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

// Đặt ở render/ (không phải platform/) vì src/platform đang do T-018 sử dụng; chỉ đọc phím,
// không chạm lưu trữ. Dùng e.code nên không phụ thuộc bố cục bàn phím.
export class KeyInput {
  private readonly state: MoveInput = { up: false, down: false, left: false, right: false };

  constructor(private readonly target: Window = window) {
    target.addEventListener('keydown', this.down);
    target.addEventListener('keyup', this.up);
    target.addEventListener('blur', this.clear);
  }

  read(): MoveInput {
    return { ...this.state };
  }

  private readonly down = (e: KeyboardEvent): void => {
    const k = MAP[e.code];
    if (k) {
      this.state[k] = true;
      e.preventDefault();
    }
  };
  private readonly up = (e: KeyboardEvent): void => {
    const k = MAP[e.code];
    if (k) this.state[k] = false;
  };
  private readonly clear = (): void => {
    this.state.up = this.state.down = this.state.left = this.state.right = false;
  };

  dispose(): void {
    this.target.removeEventListener('keydown', this.down);
    this.target.removeEventListener('keyup', this.up);
    this.target.removeEventListener('blur', this.clear);
  }
}
