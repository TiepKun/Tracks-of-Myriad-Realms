import { h } from './dom';
import laBanUrl from '../assets/ui/icon-la-ban.png';
import denUrl from '../assets/ui/icon-den.png';
import soUrl from '../assets/ui/icon-so.png';

// T-124. Ba icon phụ kiện dò dấu (T-105 C, 16x16 texel): chỉ trang trí HUD, phóng nearest gấp đôi, không thêm luật.
const KIT: ReadonlyArray<{ id: string; label: string; url: string }> = [
  { id: 'la-ban', label: 'La bàn', url: laBanUrl },
  { id: 'den', label: 'Đèn', url: denUrl },
  { id: 'so', label: 'Sổ dò dấu', url: soUrl },
];

/** HUD chỉ hiển thị; main.ts đẩy dữ liệu vào. */
export class Hud {
  readonly el = h('div', 'dc-hud');
  private readonly region = h('div', 'dc-hud-region');
  private readonly seeds = h('div', 'dc-hud-seeds');
  private readonly hint = h('div', 'dc-hud-hint');
  private readonly kit = h('div', 'dc-hud-kit');
  private readonly keys = h('div', 'dc-hud-keys', 'Shift Chạy · P Đội · M Bản đồ · T Tủ đồ · R Gọi pet');

  constructor() {
    for (const k of KIT) {
      const img = document.createElement('img');
      img.className = `dc-hud-icon dc-hud-icon-${k.id}`;
      img.src = k.url;
      img.alt = k.label;
      img.title = k.label;
      img.width = img.height = 32;
      img.draggable = false;
      this.kit.append(img);
    }
    this.el.append(this.region, this.kit, this.seeds, this.hint, this.keys);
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
