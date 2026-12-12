import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import { tamingView } from '../core/state/taming-view';
import type { DispatchOutcome } from '../game/session';
import { SPECIES } from '../core/data/species';
import { button, h } from './dom';
import { petSprite } from './pet-sprite';

export interface TamingScreenDeps {
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  /** Đóng màn: đã Tiếp tục sau khi thuần hóa, hoặc đã Rời cuộc gặp. */
  onDone: () => void;
  /** Mở menu Đội để xếp pet mới vào đội (khi đội đầy). */
  onArrange?: () => void;
  /** Có lớp UI khác (menu Đội) đang mở trên màn này: bỏ qua phím. */
  overlayOpen?: () => boolean;
}

/** Màn thuần hóa (T-042). Dựng từ `tamingView`; không biết đáp án đúng. */
export class TamingScreen {
  readonly el = h('div', 'dc-screen dc-taming');
  private state: GameState;
  private lastActionId: string | undefined;
  private success: { speciesId: string; speciesName: string; feedback: string; successText: string; joinedParty: boolean; uid: string } | null = null;
  private locked = false;
  private message = '';
  /** Đang hỏi xác nhận rời cuộc gặp (T-056): Esc hoặc nút Rời chỉ mở hỏi, không rời ngay. */
  private confirmLeave = false;
  private finished = false;
  private readonly onKey = (e: KeyboardEvent): void => this.handleKey(e);

  constructor(state: GameState, private readonly deps: TamingScreenDeps) {
    this.state = state;
    window.addEventListener('keydown', this.onKey);
    this.render();
  }

  update(state: GameState, events: readonly GameEvent[]): void {
    this.state = state;
    for (const e of events) {
      if (e.kind === 'taming-feedback') {
        this.lastActionId = e.actionId;
        this.message = '';
      } else if (e.kind === 'pet-tamed') {
        this.success = {
          speciesId: e.speciesId, speciesName: SPECIES[e.speciesId]?.name ?? e.speciesId,
          feedback: e.feedback, successText: e.successText, joinedParty: e.joinedParty, uid: e.uid,
        };
      } else if (e.kind === 'taming-left') {
        this.finish();
        return;
      }
    }
    this.locked = false;
    this.render();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }

  private finish(): void {
    if (this.finished) return;
    this.finished = true;
    this.dispose();
    this.deps.onDone();
  }

  private send(cmd: GameCommand): void {
    if (this.locked || this.finished) return;
    this.locked = true;
    this.message = '';
    this.render();
    void this.deps.dispatch(cmd).then((o) => {
      if (o.status === 'applied') return; // update() đã chạy
      this.locked = false;
      this.message = o.reason;
      this.render();
    });
  }

  private handleKey(e: KeyboardEvent): void {
    if (this.finished || e.repeat || this.deps.overlayOpen?.()) return;
    if (this.success) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape') {
        // Enter khi đang focus nút khác "Tiếp tục" thì để nút đó tự xử lý.
        const a = document.activeElement;
        if (e.code !== 'Escape' && a instanceof HTMLButtonElement && !a.classList.contains('dct-next')) return;
        e.preventDefault();
        this.finish();
      }
      return;
    }
    if (this.confirmLeave) {
      if (e.code === 'Escape') {
        e.preventDefault();
        this.setConfirm(false);
      } else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !(document.activeElement instanceof HTMLButtonElement)) {
        // Enter khi đang focus một nút thì để nút tự xử lý (tránh gửi hai lần).
        e.preventDefault();
        this.send({ kind: 'LeaveTaming' });
      }
      return;
    }
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (digit) {
      e.preventDefault();
      const a = tamingView(this.state, undefined, this.lastActionId)?.actions[Number(digit[1]) - 1];
      if (a) this.send({ kind: 'ChooseTamingAction', actionId: a.id });
    } else if (e.code === 'Escape') {
      e.preventDefault();
      this.setConfirm(true);
    }
  }

  private setConfirm(on: boolean): void {
    if (this.finished || this.locked) return;
    this.confirmLeave = on;
    this.message = '';
    this.render();
  }

  /** Tiêu đề kèm ảnh pet pixel 8x (96 px) khi loài đã có sheet T-103. */
  private head(speciesId: string | null, text: string): HTMLElement {
    const row = h('div', 'dct-head');
    const img = speciesId ? petSprite(speciesId, 8) : null;
    if (img) row.append(img);
    row.append(h('h1', '', text));
    return row;
  }

  private render(): void {
    const panel = h('div', 'dct-panel');
    if (this.success) {
      const s = this.success;
      panel.append(this.head(s.speciesId, `${s.speciesName} tin bạn`), h('p', 'dct-feedback is-good', s.feedback), h('p', 'dct-success', s.successText));
      if (!s.joinedParty) panel.append(h('p', 'dc-sub', 'Đội đã đầy, pet mới nằm trong sổ chờ xếp đội.'));
      const actions = h('div', 'dc-actions');
      const p = this.state.persistent;
      const following = p.followerUid === s.uid && p.followerVisible;
      const follow = button(following ? 'Đang đi theo' : 'Cho đi theo', 'dc-btn dct-follow', () => this.send({ kind: 'SetFollower', uid: s.uid }));
      follow.disabled = this.locked || following;
      actions.append(follow);
      if (!s.joinedParty) actions.append(button('Xếp đội', 'dc-btn dct-arrange', () => this.deps.onArrange?.()));
      const next = button('Tiếp tục (Enter)', 'dc-btn primary dct-next', () => this.finish());
      actions.append(next);
      if (this.message) panel.append(h('p', 'dc-msg', this.message));
      panel.append(actions);
      this.el.replaceChildren(panel);
      if (!this.locked) queueMicrotask(() => next.focus());
      return;
    }
    const view = tamingView(this.state, undefined, this.lastActionId);
    const pending = this.state.persistent.pendingTaming;
    const name = view?.speciesName ?? (pending ? (SPECIES[pending.speciesId]?.name ?? pending.speciesId) : 'Pet hoang');
    panel.append(this.head(pending?.speciesId ?? null, name));
    if (this.confirmLeave) {
      panel.append(h('p', 'dct-confirm', `Rời đi? ${name} sẽ trở lại hoang dã, lần sau phải đánh lại.`));
      if (this.message) panel.append(h('p', 'dc-msg', this.message));
      const row = h('div', 'dc-actions');
      const stay = button('Ở lại (Esc)', 'dc-btn primary', () => this.setConfirm(false));
      const go = button('Rời đi (Enter)', 'dc-btn danger', () => this.send({ kind: 'LeaveTaming' }));
      stay.disabled = this.locked;
      go.disabled = this.locked;
      row.append(stay, go);
      panel.append(row);
      this.el.replaceChildren(panel);
      return;
    }
    if (view) {
      panel.append(h('p', 'dct-signal', view.signal));
      if (view.hint) panel.append(h('p', 'dct-hint', view.hint));
      panel.append(h('h2', '', 'Bạn làm gì?'));
      const list = h('div', 'dct-actions');
      view.actions.forEach((a, i) => {
        const b = button(`${i + 1} · ${a.label}`, 'dc-btn dct-act', () => this.send({ kind: 'ChooseTamingAction', actionId: a.id }));
        b.disabled = this.locked;
        list.append(b);
      });
      panel.append(list);
      if (view.feedback) panel.append(h('p', 'dct-feedback is-bad', view.feedback));
    } else {
      panel.append(h('p', 'dc-sub', 'Không đọc được cuộc gặp này. Bạn có thể rời đi.'));
    }
    if (this.message) panel.append(h('p', 'dc-msg', this.message));
    const actions = h('div', 'dc-actions');
    const leave = button('Rời cuộc gặp (Esc)', 'dc-btn', () => this.setConfirm(true));
    leave.disabled = this.locked;
    actions.append(leave);
    panel.append(actions);
    this.el.replaceChildren(panel);
  }
}
