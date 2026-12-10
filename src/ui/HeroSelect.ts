import type { HeroBody, HeroCalling } from '../core/state/types';
import { button, h } from './dom';

const BODIES: { id: HeroBody; name: string; desc: string; color: string }[] = [
  { id: 'nam', name: 'Nam', desc: 'Áo choàng xanh rêu', color: '#4f8f5a' },
  { id: 'nu', name: 'Nữ', desc: 'Áo choàng cam đất', color: '#c9783c' },
];
const CALLINGS: { id: HeroCalling; name: string; desc: string }[] = [
  { id: 'do-dau', name: 'Dò dấu', desc: 'Thấy dấu vết từ xa hơn' },
  { id: 'cham-thu', name: 'Chăm thú', desc: 'Thêm một gợi ý khi thuần hóa' },
];

export interface HeroSelectOptions {
  onStart: (body: HeroBody, calling: HeroCalling) => void;
}

/** Màn chọn Nhà Chinh Phục. Xem trước bằng chữ và màu, chưa có mô hình 3D. */
export class HeroSelect {
  readonly el = h('div', 'dc-screen');
  private body: HeroBody = 'nam';
  private calling: HeroCalling = 'do-dau';
  private readonly bodyBtns = new Map<HeroBody, HTMLButtonElement>();
  private readonly callBtns = new Map<HeroCalling, HTMLButtonElement>();
  private readonly preview = h('div', 'dc-preview');
  private readonly start: HTMLButtonElement;
  private readonly msg = h('div', 'dc-msg');

  constructor(private readonly opts: HeroSelectOptions) {
    const panel = h('div', 'dc-panel');
    panel.append(h('h1', '', 'Nhà Chinh Phục'), h('p', 'dc-sub', 'Chọn dáng vẻ và nghề để bước qua Trạm Giao Giới.'));

    panel.append(h('h2', '', 'Thân hình'));
    const r1 = h('div', 'dc-row');
    for (const b of BODIES) {
      const c = button('', 'dc-card', () => this.pickBody(b.id));
      const sw = h('i', 'dc-swatch');
      sw.style.background = b.color;
      const t = h('b');
      t.append(sw, document.createTextNode(b.name));
      c.append(t, h('span', '', b.desc));
      this.bodyBtns.set(b.id, c);
      r1.append(c);
    }
    panel.append(r1, h('h2', '', 'Nghề'));
    const r2 = h('div', 'dc-row');
    for (const k of CALLINGS) {
      const c = button('', 'dc-card', () => this.pickCalling(k.id));
      c.append(h('b', '', k.name), h('span', '', k.desc));
      this.callBtns.set(k.id, c);
      r2.append(c);
    }
    this.start = button('Bắt đầu', 'dc-btn primary', () => this.opts.onStart(this.body, this.calling));
    const actions = h('div', 'dc-actions');
    actions.append(this.start, this.msg);
    panel.append(r2, this.preview, actions);
    this.el.append(panel);
    this.refresh();
  }

  setBusy(busy: boolean): void {
    this.start.disabled = busy;
    for (const b of [...this.bodyBtns.values(), ...this.callBtns.values()]) b.disabled = busy;
  }

  setMessage(text: string): void {
    this.msg.textContent = text;
  }

  private pickBody(b: HeroBody): void {
    this.body = b;
    this.refresh();
  }
  private pickCalling(k: HeroCalling): void {
    this.calling = k;
    this.refresh();
  }

  private refresh(): void {
    for (const [id, b] of this.bodyBtns) b.setAttribute('aria-pressed', String(id === this.body));
    for (const [id, b] of this.callBtns) b.setAttribute('aria-pressed', String(id === this.calling));
    const b = BODIES.find((x) => x.id === this.body)!;
    const k = CALLINGS.find((x) => x.id === this.calling)!;
    this.preview.style.setProperty('--c', b.color);
    this.preview.textContent = `Nhà Chinh Phục ${b.name.toLowerCase()}, ${b.desc.toLowerCase()}. Nghề ${k.name}: ${k.desc.toLowerCase()}.`;
  }

  dispose(): void {
    this.el.remove();
  }
}
