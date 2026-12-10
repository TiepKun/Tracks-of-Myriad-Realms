import { h } from './dom';

/** HUD chỉ hiển thị; main.ts đẩy dữ liệu vào. */
export class Hud {
  readonly el = h('div', 'dc-hud');
  private readonly region = h('div', 'dc-hud-region');
  private readonly seeds = h('div', 'dc-hud-seeds');
  private readonly hint = h('div', 'dc-hud-hint');

  constructor() {
    this.el.append(this.region, this.seeds, this.hint);
    this.el.hidden = true;
    this.hint.hidden = true;
  }

  setVisible(v: boolean): void {
    this.el.hidden = !v;
  }
  setRegion(name: string): void {
    this.region.textContent = name;
  }
  setSeeds(n: number): void {
    this.seeds.textContent = `Hạt Mưa × ${n}`;
  }
  setHint(text: string | null): void {
    const t = text ?? '';
    if (this.hint.textContent !== t) this.hint.textContent = t;
    this.hint.hidden = text === null;
  }
}
