import type { EncounterPreview } from '../game/encounter-preview';
import { button, h } from './dom';

/** Màn trận tạm (M1): chỉ hiện thông tin, chưa có luật. Nút Rời hoặc Esc đóng màn. */
export class BattleStub {
  readonly el = h('div', 'dc-screen dc-battle');
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape') {
      e.preventDefault();
      this.close();
    }
  };
  private closed = false;

  constructor(preview: EncounterPreview, private readonly onLeave: () => void) {
    const panel = h('div', 'dc-panel');
    panel.append(h('h1', '', `Gặp ${preview.speciesName}`));
    const foe = h('div', 'dc-preview');
    foe.append(h('b', '', preview.speciesName), h('div', 'dc-foe-hp', `HP ${preview.enemyHp}`));
    if (preview.intent) {
      const i = preview.intent;
      foe.append(h('div', 'dc-foe-intent', `Ý định vòng 1: ${i.name} · sức ${i.power} · ${i.target}`));
    }
    panel.append(foe, h('h2', '', 'Đội hình của bạn'));
    const row = h('div', 'dc-row');
    for (const s of preview.slots) {
      const c = h('div', 'dc-card');
      c.append(h('b', '', s.slot), h('span', '', s.pet));
      row.append(c);
    }
    panel.append(row);
    if (preview.note) panel.append(h('p', 'dc-sub', preview.note));
    panel.append(h('p', 'dc-msg', 'Bản thử: trận đấu sẽ có ở M2'));
    const actions = h('div', 'dc-actions');
    const leave = button('Rời', 'dc-btn primary', () => this.close());
    actions.append(leave);
    panel.append(actions);
    this.el.append(panel);
    window.addEventListener('keydown', this.onKey);
    queueMicrotask(() => leave.focus());
  }

  private close(): void {
    if (this.closed) return;
    this.closed = true;
    this.dispose();
    this.onLeave();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }
}
