import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import type { DispatchOutcome } from '../game/session';
import { button, h } from './dom';
import { outfitSprite } from './hero-sprite';
import { outfitKey, outfitNote, outfitView } from './outfit-model';

export interface OutfitScreenDeps {
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  onClose: () => void;
}

/** Màn Tủ đồ (phím T): ba bộ trang phục của Nhà Chinh Phục. Mặc qua lệnh `SetOutfit`; bộ khóa hiện mờ kèm lý do, không mặc được. */
export class OutfitScreen {
  readonly el = h('div', 'dc-screen dc-outfit');
  private state: GameState;
  private index = 0;
  private locked = false;
  private message = '';
  private closed = false;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.closed || e.altKey || e.ctrlKey || e.metaKey) return;
    const rows = outfitView(this.state).rows;
    const r = outfitKey(this.index, rows.length, e.code);
    if (r === null) return;
    e.preventDefault(); // Enter trên nút đang focus không được bấm thêm lần nữa
    e.stopPropagation();
    if (e.repeat) return;
    if (r === 'close') this.close();
    else if (r === 'wear') this.wear(this.index);
    else this.select(r);
  };

  constructor(state: GameState, private readonly deps: OutfitScreenDeps) {
    this.state = state;
    const v = outfitView(state);
    this.index = Math.max(0, v.rows.findIndex((r) => r.worn));
    this.message = outfitNote(v.rows[this.index] as (typeof v.rows)[number]);
    document.addEventListener('keydown', this.onKey, true);
    this.render();
  }

  update(state: GameState, events: readonly GameEvent[]): void {
    this.state = state;
    const rows = outfitView(state).rows;
    for (const e of events) {
      if (e.kind === 'outfit-set') {
        const i = rows.findIndex((r) => r.id === e.outfitId);
        if (i >= 0) this.index = i;
        this.message = `Đã mặc ${rows[this.index]?.name ?? ''}.`;
      }
    }
    this.locked = false;
    this.render();
  }

  close(): void {
    if (this.closed) return;
    this.dispose();
    this.deps.onClose();
  }

  dispose(): void {
    this.closed = true;
    document.removeEventListener('keydown', this.onKey, true);
    this.el.remove();
  }

  private select(i: number): void {
    const rows = outfitView(this.state).rows;
    this.index = i;
    const row = rows[i];
    if (row) this.message = outfitNote(row);
    this.render();
  }

  private wear(i: number): void {
    const row = outfitView(this.state).rows[i];
    if (!row || this.locked) return;
    this.index = i;
    if (!row.unlocked) {
      this.message = outfitNote(row); // bộ khóa: chỉ báo lý do, không gửi lệnh
      this.render();
      return;
    }
    if (row.worn) {
      this.message = outfitNote(row);
      this.render();
      return;
    }
    this.locked = true;
    this.render();
    void this.deps.dispatch({ kind: 'SetOutfit', outfitId: row.id }).then((o) => {
      if (this.closed || o.status === 'applied') return; // update() đã chạy
      this.locked = false;
      this.message = o.reason;
      this.render();
    });
  }

  private render(): void {
    const v = outfitView(this.state);
    const panel = h('div', 'dc-panel');
    panel.append(h('h1', '', 'Tủ đồ'), h('p', 'dc-sub', 'Chọn bộ trang phục. ← → để chọn, Enter để mặc, Esc để đóng.'));
    const row = h('div', 'dc-row dc-hero-row dco-row');
    v.rows.forEach((r, i) => {
      const cls = `dc-card dc-hero-card dco-card${r.unlocked ? '' : ' is-locked'}${r.worn ? ' is-worn' : ''}${i === this.index ? ' is-cursor' : ''}`;
      const c = button('', cls, () => this.wear(i));
      c.dataset.outfit = r.id;
      c.setAttribute('aria-pressed', String(r.worn));
      if (!r.unlocked) c.setAttribute('aria-disabled', 'true');
      c.append(outfitSprite(v.body, r.id, 6), h('b', '', r.name), h('span', '', r.unlocked ? r.desc : r.lockedText));
      if (r.worn) c.append(h('span', 'dco-tag', 'Đang mặc'));
      row.append(c);
    });
    const actions = h('div', 'dc-actions');
    actions.append(button('Đóng', 'dc-btn', () => this.close()), h('div', 'dc-msg dco-msg', this.message));
    panel.append(row, actions);
    this.el.replaceChildren(panel);
  }
}
