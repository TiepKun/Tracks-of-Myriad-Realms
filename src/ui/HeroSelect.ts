import type { HeroBody, HeroCalling } from '../core/state/types';
import { button, h } from './dom';
import { heroSprite } from './hero-sprite';

// T-118: hai Nhà Chinh Phục riêng (T-075 C "Người Lang Thang"), chân dung pixel thay cho ô màu.
const BODIES: { id: HeroBody; name: string; desc: string; color: string }[] = [
  { id: 'nam', name: 'Nam', desc: 'Mũ vành mù tạt, áo tơi rỉ sắt', color: '#c18a2d' },
  { id: 'nu', name: 'Nữ', desc: 'Khăn đỏ cam, bím tóc lệch vai', color: '#d74720' },
];
const CALLINGS: { id: HeroCalling; name: string; desc: string }[] = [
  { id: 'do-dau', name: 'Dò dấu', desc: 'Thấy dấu vết từ xa hơn' },
  { id: 'cham-thu', name: 'Chăm thú', desc: 'Thêm một gợi ý khi thuần hóa' },
];

export interface HeroSelectOptions {
  onStart: (body: HeroBody, calling: HeroCalling) => void;
  /** Thân đang chọn lúc mở (e2e `?hero=nu`); mặc định nam. */
  initialBody?: HeroBody;
}

/** Phím trên màn chọn: ←/→ đổi nam/nữ, Enter bắt đầu. Hàm thuần (test được); null = không xử lý. */
export function heroSelectKey(current: HeroBody, code: string): HeroBody | 'start' | null {
  const i = BODIES.findIndex((b) => b.id === current);
  if (code === 'ArrowLeft') return BODIES[(i + BODIES.length - 1) % BODIES.length]!.id;
  if (code === 'ArrowRight') return BODIES[(i + 1) % BODIES.length]!.id;
  if (code === 'Enter' || code === 'NumpadEnter') return 'start';
  return null;
}

/** Màn chọn Nhà Chinh Phục: hai chân dung pixel, chọn bằng chuột hoặc ←/→, Enter để bắt đầu. */
export class HeroSelect {
  readonly el = h('div', 'dc-screen');
  private body: HeroBody;
  private calling: HeroCalling = 'do-dau';
  private readonly bodyBtns = new Map<HeroBody, HTMLButtonElement>();
  private readonly callBtns = new Map<HeroCalling, HTMLButtonElement>();
  private readonly preview = h('div', 'dc-preview');
  private readonly start: HTMLButtonElement;
  private readonly msg = h('div', 'dc-msg');

  private readonly onKey = (e: KeyboardEvent): void => {
    if (this.busy || e.altKey || e.ctrlKey || e.metaKey) return;
    const r = heroSelectKey(this.body, e.code);
    if (r === null) return;
    e.preventDefault(); // Enter trên nút đang focus không được bấm thêm lần nữa
    e.stopPropagation();
    if (e.repeat) return;
    if (r === 'start') this.opts.onStart(this.body, this.calling);
    else this.pickBody(r);
  };
  private busy = false;

  constructor(private readonly opts: HeroSelectOptions) {
    this.body = opts.initialBody ?? 'nam';
    const panel = h('div', 'dc-panel');
    panel.append(h('h1', '', 'Chọn Nhà Chinh Phục'), h('p', 'dc-sub', 'Chọn dáng vẻ và nghề để bước qua Trạm Giao Giới. Phím ← → để chọn, Enter để bắt đầu.'));

    panel.append(h('h2', '', 'Thân hình'));
    const r1 = h('div', 'dc-row dc-hero-row');
    for (const b of BODIES) {
      const c = button('', 'dc-card dc-hero-card', () => this.pickBody(b.id));
      const t = h('b', '', b.name);
      c.append(heroSprite(b.id, 6), t, h('span', '', b.desc));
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
    document.addEventListener('keydown', this.onKey, true);
    this.refresh();
  }

  setBusy(busy: boolean): void {
    this.busy = busy;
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
    document.removeEventListener('keydown', this.onKey, true);
    this.el.remove();
  }
}
