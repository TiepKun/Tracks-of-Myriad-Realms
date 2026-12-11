import type { GameState } from '../core/state/types';
import { button, h } from './dom';
import { ketDemoModel } from './trace-model';

export interface KetDemoDeps {
  onContinue: () => void;
}

/** Màn kết demo tạm (T-081): pet đã thuần hóa và cổng Biển Treo vừa phát hiện. */
export class KetDemoScreen {
  readonly el = h('div', 'dc-screen dct-ket');
  private closed = false;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && !e.repeat) {
      e.preventDefault();
      this.finish();
    }
  };

  constructor(state: GameState, private readonly deps: KetDemoDeps) {
    const m = ketDemoModel(state);
    const panel = h('div', 'dct-ket-panel');
    const pets = h('ul', 'dct-ket-pets');
    for (const p of m.pets) pets.append(h('li', 'dct-ket-pet', p));
    const go = button('Tiếp tục khám phá', 'dct-btn dct-primary', () => this.finish());
    panel.append(
      h('span', 'dct-kicker', 'KẾT DEMO'),
      h('h1', 'dct-title', 'Lối tới Biển Treo đã mở'),
      h('p', 'dct-ket-gate', m.gate),
      h('h2', 'dct-ket-h', 'Pet đã thuần hóa'),
      pets,
      go,
    );
    this.el.append(panel);
    window.addEventListener('keydown', this.onKey);
    window.setTimeout(() => go.focus(), 0);
  }

  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }

  private finish(): void {
    if (this.closed) return;
    this.dispose();
    this.deps.onContinue();
  }
}
