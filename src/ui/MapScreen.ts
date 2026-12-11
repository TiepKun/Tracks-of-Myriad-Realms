import type { GameState } from '../core/state/types';
import { button, h } from './dom';
import { mapModel, NHAN_RECORDING } from './trace-model';
import type { MapModel, MapNode } from './trace-model';

export interface MapScreenDeps {
  onClose: () => void;
  /** Có: cảnh mở bản đồ tạm của Chỉ Cổng (tối dần, đường Biển Treo hiện, câu của Nhạn). Nút Tiếp tục gọi hàm này. */
  reveal?: { onContinue: () => void };
}

const NS = 'http://www.w3.org/2000/svg';
function s<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, text?: string): SVGElementTagNameMap[K] {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Đường cong mực nối hai nút (control point lệch để đường quanh co). */
function edgePath(a: MapNode, b: MapNode): string {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  const nx = (b.y - a.y) * 0.18;
  const ny = (a.x - b.x) * 0.18;
  return `M${a.x} ${a.y}Q${mx + nx} ${my + ny} ${b.x} ${b.y}`;
}

function label(g: SVGElement, n: MapNode, below = 34): void {
  const w = n.label.length * 11.5 + 28;
  g.append(
    s('rect', { x: n.x - w / 2, y: n.y + below - 22, width: w, height: 34, rx: 11, class: 'dct-map-label-bg' }),
    s('text', { x: n.x, y: n.y + below + 2, 'text-anchor': 'middle', class: 'dct-map-label' }, n.label),
  );
}

function buildSvg(m: MapModel, reveal: boolean): SVGSVGElement {
  const svg = s('svg', { viewBox: '0 0 1000 470', class: 'dct-map-svg', role: 'img', 'aria-label': 'Bản đồ Rừng Mưa Ngược' });
  const by = new Map(m.nodes.map((n) => [n.id, n]));
  // Đường đi.
  for (const e of m.edges) {
    const a = by.get(e.from);
    const b = by.get(e.to);
    if (!a || !b) continue;
    const d = edgePath(a, b);
    const fresh = e.to === 'bien-treo';
    const g = s('g', { class: `dct-map-edge${e.dim ? ' is-dim' : ''}${fresh && reveal ? ' is-fresh' : ''}` });
    g.append(s('path', { d, class: 'dct-map-road' }), s('path', { d, class: 'dct-map-ink', pathLength: 100 }));
    svg.append(g);
  }
  // Vùng khoanh dấu mờ.
  const around = m.zone ? by.get(m.zone.around) : undefined;
  if (m.zone && around) {
    svg.append(s('ellipse', { cx: around.x, cy: around.y - 4, rx: 118, ry: 78, class: 'dct-map-zone' }));
    const w = 190;
    svg.append(
      s('rect', { x: around.x - w / 2, y: around.y + 62, width: w, height: 40, rx: 12, class: 'dct-map-tag' }),
      s('text', { x: around.x, y: around.y + 89, 'text-anchor': 'middle', class: 'dct-map-tag-text' }, m.zone.label),
    );
  }
  // Nút.
  for (const n of m.nodes) {
    const g = s('g', { class: `dct-map-node${n.dim ? ' is-dim' : ''}${n.here ? ' is-here' : ''}${n.id === 'bien-treo' && reveal ? ' is-fresh' : ''}`, 'data-node': n.id });
    g.append(s('circle', { cx: n.x, cy: n.y, r: n.id === 'bien-treo' ? 13 : 10, class: 'dct-map-dot' }));
    label(g, n);
    if (n.dim) {
      g.append(s('text', { x: n.x, y: n.y + 66, 'text-anchor': 'middle', class: 'dct-map-sub' }, 'Chưa mở lối'));
    }
    if (n.here) {
      g.append(
        s('circle', { cx: n.x, cy: n.y - 26, r: 17, class: 'dct-map-me' }),
        s('path', { d: `M${n.x} ${n.y - 40}l9 22l-9-5l-9 5Z`, class: 'dct-map-me-arrow' }),
        s('text', { x: n.x, y: n.y + 66, 'text-anchor': 'middle', class: 'dct-map-here' }, 'Bạn ở đây'),
      );
    }
    svg.append(g);
  }
  // Ghim điểm gặp: đặt lệch sang phải nút để không đè mũi tên "Bạn ở đây" và nhãn nút (điểm gặp ở Bãi Đá Chỉ Phương).
  const at = m.pin ? by.get(m.pin.at) : undefined;
  if (m.pin && at) {
    const px = at.x + 62;
    const py = at.y + 8;
    const g = s('g', { class: 'dct-map-pin' });
    g.append(
      s('path', { d: `M${px} ${py - 18}l-13-24a15 15 0 1 1 26 0Z`, class: 'dct-map-pin-shape' }),
      s('circle', { cx: px, cy: py - 52, r: 5, class: 'dct-map-pin-dot' }),
      s('rect', { x: px + 24, y: py - 70, width: 128, height: 36, rx: 11, class: 'dct-map-tag' }),
      s('text', { x: px + 88, y: py - 46, 'text-anchor': 'middle', class: 'dct-map-tag-text is-coral' }, m.pin.label),
    );
    svg.append(g);
  }
  return svg;
}

/** Bản đồ M (T-080) và cảnh mở bản đồ của Chỉ Cổng (T-081, `reveal`). Sơ đồ, không dùng tọa độ thật. */
export class MapScreen {
  readonly el = h('div', 'dc-screen dct-map');
  private closed = false;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && !e.repeat && !this.closed) {
      e.preventDefault();
      this.close();
    }
  };

  constructor(state: GameState, private readonly deps: MapScreenDeps) {
    const reveal = deps.reveal !== undefined;
    const m = mapModel(state);
    if (reveal) this.el.classList.add('is-reveal');
    const paper = h('div', 'dct-paper');
    const head = h('header', 'dct-head dct-map-head');
    const titles = h('div', 'dct-titles');
    titles.append(h('span', 'dct-kicker', 'DẤU CHÂN VẠN GIỚI'), h('h1', 'dct-title', 'Bản đồ · Rừng Mưa Ngược'));
    head.append(titles);
    if (!reveal) head.append(button('M / Esc · Đóng', 'dct-btn dct-small', () => this.close()));

    const body = h('div', 'dct-map-body');
    body.append(buildSvg(m, reveal));

    const foot = h('footer', 'dct-map-foot');
    const legend = h('ul', 'dct-legend');
    for (const [cls, text] of [['me', 'Vị trí của bạn'], ['zone', 'Vùng dấu mờ'], ['pin', 'Ghim điểm gặp'], ['road', 'Đường đi']] as const) {
      const li = h('li', `dct-legend-item is-${cls}`);
      li.append(h('i', 'dct-legend-mark'), h('span', undefined, text));
      legend.append(li);
    }
    foot.append(legend, h('p', 'dct-map-caption', m.caption));
    paper.append(head, body, foot);
    this.el.append(paper);

    if (deps.reveal) {
      const cont = deps.reveal;
      const rec = h('div', 'dct-record');
      rec.append(h('b', 'dct-record-who', 'Ghi âm của Nhạn'), h('p', 'dct-record-line', `“${NHAN_RECORDING}”`));
      const go = button('Tiếp tục', 'dct-btn dct-primary', () => {
        if (this.closed) return;
        this.dispose();
        cont.onContinue();
      });
      rec.append(go);
      this.el.append(rec);
      window.setTimeout(() => go.focus(), 0);
    } else {
      window.addEventListener('keydown', this.onKey);
    }
  }

  /** Đang là cảnh Chỉ Cổng (không đóng bằng M/Esc). */
  get isScene(): boolean {
    return this.deps.reveal !== undefined;
  }

  close(): void {
    if (this.closed) return;
    this.dispose();
    this.deps.onClose();
  }

  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }
}
