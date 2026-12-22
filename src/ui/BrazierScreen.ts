import { DUNGEONS } from '../core/data/dungeons';
import { progressOf, roomOf } from '../core/state/dungeon';
import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import type { DispatchOutcome } from '../game/session';
import { button, h } from './dom';

// T-137 (M6 §4). Menu tạm của Đài Lửa Tinh: thắp, nghỉ (hồi đầy và lưu), về cửa hang. Giao diện thật là việc T-138/T-139.

export interface BrazierDeps {
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  onClose: () => void;
}

export interface BrazierModel {
  lit: boolean;
  roomName: string;
  exitName: string;
}

/** Dữ liệu hiển thị của Đài ở phòng hiện tại (thuần). */
export function brazierModel(state: GameState): BrazierModel {
  const p = state.persistent;
  const room = roomOf(p.regionId, DUNGEONS);
  const lit = !!room && progressOf(p, room.dungeon.id).litBraziers.includes(room.room.id);
  return { lit, roomName: room?.room.name ?? '', exitName: room?.dungeon.name ?? 'hang' };
}

export class BrazierScreen {
  readonly el = h('div', 'dc-screen dct-ket dct-lua');
  private readonly panel = h('div', 'dct-ket-panel');
  private readonly status = h('p', 'dct-ket-gate');
  private readonly actions = h('div', 'dct-lua-actions');
  private state: GameState;
  /** Phòng có Đài này (vùng lúc mở menu). Vùng đổi (ví dụ "Về cửa hang") thì menu đóng ngay, không dựng lại. */
  private readonly roomId: string;
  private busy = false;
  private closed = false;
  private message = '';
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && !e.repeat && !this.closed) {
      e.preventDefault();
      this.close();
    }
  };

  constructor(state: GameState, private readonly brazierId: string, private readonly deps: BrazierDeps) {
    this.state = state;
    this.roomId = state.persistent.regionId;
    this.panel.append(h('span', 'dct-kicker', 'ĐÀI LỬA TINH'), h('h1', 'dct-title', ''), this.status, this.actions);
    this.el.append(this.panel);
    this.sync();
    window.addEventListener('keydown', this.onKey);
  }

  update(state: GameState, _events: readonly GameEvent[]): void {
    this.state = state;
    if (this.closed) return;
    // T-154: "Về cửa hang" đổi vùng trước khi lời hứa của dispatch xong; dựng lại lúc này sẽ ra menu rỗng ("Đài còn nguội.").
    if (state.persistent.regionId !== this.roomId) {
      this.close();
      return;
    }
    this.sync();
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
    this.deps.onClose();
  }

  private sync(): void {
    const m = brazierModel(this.state);
    (this.panel.querySelector('.dct-title') as HTMLElement).textContent = m.roomName;
    this.status.textContent = this.message || (m.lit ? 'Lửa tinh đang cháy. Đây là điểm hồi sinh của bạn.' : 'Đài còn nguội.');
    this.actions.replaceChildren();
    const main = m.lit
      ? button('Nghỉ bên Đài (hồi đầy, lưu)', 'dct-btn dct-primary', () => this.rest())
      : button('Thắp Đài (hồi đầy, lưu)', 'dct-btn dct-primary', () => this.rest());
    main.disabled = this.busy;
    this.actions.append(main);
    if (m.lit) {
      const leave = button('Về cửa hang', 'dct-btn', () => this.leave());
      leave.disabled = this.busy;
      this.actions.append(leave);
    }
    const close = button('Esc · Đóng', 'dct-btn', () => this.close());
    this.actions.append(close);
    window.setTimeout(() => {
      if (!this.closed && !this.busy) main.focus();
    }, 0);
  }

  private rest(): void {
    if (this.busy) return;
    const wasLit = brazierModel(this.state).lit;
    this.run({ kind: 'UseBrazier', brazierId: this.brazierId }, () => {
      this.message = wasLit ? 'Cả đội đã hồi đầy. Đã lưu.' : 'Đài đã thắp. Cả đội hồi đầy, đã lưu.';
    });
  }

  private leave(): void {
    if (this.busy) return;
    this.run({ kind: 'LeaveDungeon' }, () => this.close());
  }

  private run(cmd: GameCommand, onApplied: () => void): void {
    this.busy = true;
    this.sync();
    void this.deps.dispatch(cmd).then((o) => {
      this.busy = false;
      if (o.status === 'applied') onApplied();
      else this.message = o.reason;
      if (!this.closed) this.sync();
    });
  }
}
