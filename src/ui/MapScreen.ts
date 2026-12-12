import mapSvg from '../assets/maps/ban-do-m.svg?raw';
import type { GameState } from '../core/state/types';
import { button, h } from './dom';
import { mapModel, mapNodeLine, NHAN_RECORDING } from './trace-model';
import type { MapModel, MapNodeId } from './trace-model';

export interface MapScreenDeps {
  onClose: () => void;
  /** Có: cảnh mở bản đồ tạm của Chỉ Cổng (tối dần, đường Biển Treo hiện, câu của Nhạn). Nút Tiếp tục gọi hàm này. */
  reveal?: { onContinue: () => void };
}

// T-113. Bản đồ M theo T-108 B (pixel 2.5D): SVG nhúng nội tuyến từ src/assets/maps/ban-do-m.svg (đã bỏ nhãn "Bản Giới"
// lẻ và chữ "B" thừa ở la bàn). Id trong SVG: node-*, hit-*, edge-*, flag-*, layer-*, art-*. Mô hình `mapModel` quyết định
// nút nào mờ/hiện, cờ Dấu Chân, vùng dấu mờ, ghim điểm gặp, Biển Treo; ở đây chỉ bật tắt phần tử và nhận bấm.

/** Chân đảo theo id nút trong SVG (đồng bộ `node-<id>` / `transform` trong file). */
const NODE_CENTER: Record<MapNodeId, [number, number]> = {
  tram: [388, 592],
  'loi-re': [600, 444],
  'mua-nguoc': [808, 548],
  'bai-da': [1040, 416],
  dai: [1248, 264],
  'bien-treo': [1384, 472],
};

/** Vị trí khung "Bạn ở đây" và mũi tên so với tâm đảo, chọn nơi trống quanh từng đảo (nhãn tên có thể nằm trên hoặc dưới). */
const HERE_PLACE: Record<MapNodeId, { tag: [number, number]; arrow: [number, number] }> = {
  tram: { tag: [0, 0], arrow: [0, 0] },
  'loi-re': { tag: [-170, 30], arrow: [-90, 40] },
  'mua-nguoc': { tag: [0, -20], arrow: [0, -20] },
  'bai-da': { tag: [-190, 90], arrow: [-100, 80] },
  dai: { tag: [-190, 80], arrow: [-100, 70] },
  'bien-treo': { tag: [0, -20], arrow: [0, -20] },
};

const NODE_IDS: MapNodeId[] = ['tram', 'loi-re', 'mua-nguoc', 'bai-da', 'dai', 'bien-treo'];
const EDGE_IDS: Record<string, string> = {
  'tram>loi-re': 'edge-tram-loi-re',
  'loi-re>mua-nguoc': 'edge-loi-re-mua-nguoc',
  'mua-nguoc>bai-da': 'edge-mua-nguoc-bai-da',
  'bai-da>dai': 'edge-bai-da-dai',
  'dai>bien-treo': 'edge-dai-bien-treo',
};

/** Dựng SVG bản đồ từ file gốc và áp trạng thái `m`. Trả về phần tử gốc (chưa gắn sự kiện). */
function buildMap(m: MapModel, reveal: boolean): SVGSVGElement {
  const host = document.createElement('div');
  host.innerHTML = mapSvg;
  const svg = host.querySelector('svg') as SVGSVGElement;
  svg.setAttribute('class', 'dct-map-svg');
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('role', 'group');
  svg.setAttribute('aria-label', 'Bản đồ Vạn Giới');
  const $ = (id: string): SVGElement | null => svg.querySelector(`#${id}`);
  const by = new Map(m.nodes.map((n) => [n.id, n]));

  // Đường đi: đoạn nào chưa mở thì nét đứt mờ; Biển Treo hiện khi Chỉ Cổng đã dùng.
  for (const e of m.edges) {
    const el = $(EDGE_IDS[`${e.from}>${e.to}`] ?? '');
    if (!el) continue;
    el.removeAttribute('display');
    if (e.dim) {
      el.setAttribute('opacity', '0.55');
      el.setAttribute('stroke-dasharray', '16 12');
    } else {
      el.setAttribute('opacity', '1');
      el.removeAttribute('stroke-dasharray');
    }
    if (e.to === 'bien-treo' && reveal) el.classList.add('is-fresh');
  }
  const mua = by.get('mua-nguoc');
  $('art-mua-nguoc')?.setAttribute('opacity', mua?.dim ? '0.72' : '1');

  // Nút: chỉ giữ nút có trong mô hình; nút mờ giữ nguyên hình nhưng aria nói chưa mở.
  for (const id of NODE_IDS) {
    const g = $(`node-${id}`);
    const n = by.get(id);
    if (!g) continue;
    if (!n) {
      g.remove();
      continue;
    }
    g.removeAttribute('display');
    g.classList.add('dct-map-node');
    if (n.dim) g.classList.add('is-dim');
    if (n.here) g.classList.add('is-here');
    if (n.visited) g.classList.add('is-visited');
    if (id === 'bien-treo' && reveal) g.classList.add('is-fresh');
    if (n.dim) {
      // Dòng nhỏ dưới bảng tên cho nút chưa mở lối (bảng tên cao 44, tâm chữ ở y = 127).
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      t.setAttribute('x', '0');
      t.setAttribute('y', '170');
      t.setAttribute('fill', '#764397');
      t.setAttribute('font-size', '18');
      t.setAttribute('class', 'dct-map-sub');
      t.textContent = 'Chưa mở lối';
      g.append(t);
    }
    g.setAttribute('role', 'button');
    g.setAttribute('tabindex', '0');
    g.setAttribute('aria-label', `${n.label}, ${n.status === 'here' ? 'bạn ở đây' : n.status === 'da-toi' ? 'đã tới' : n.status === 'chua-mo' ? 'chưa mở lối' : 'chưa tới'}`);
  }

  // Cờ Dấu Chân: chỉ ở nút đang hiện và đã tới.
  for (const id of NODE_IDS) {
    const f = $(`flag-${id}`);
    if (!f) continue;
    const n = by.get(id);
    if (n?.visited) f.removeAttribute('display');
    else f.remove();
  }

  // "Bạn ở đây": đặt khung chữ và mũi tên cạnh đảo hiện tại; không có nút hiện tại thì bỏ.
  const here = m.nodes.find((n) => n.here);
  const layerHere = $('layer-here');
  if (here && layerHere) {
    const [cx, cy] = NODE_CENTER[here.id];
    const p = HERE_PLACE[here.id];
    layerHere.setAttribute('transform', `translate(${cx} ${cy})`);
    $('here-tag')?.setAttribute('transform', `translate(${p.tag[0]} ${p.tag[1]})`);
    $('here-arrow')?.setAttribute('transform', `translate(${p.arrow[0]} ${p.arrow[1]})`);
  } else layerHere?.remove();

  // Vùng dấu mờ và ghim điểm gặp: mỗi lớp chỉ có trong DOM khi đang áp dụng.
  const zone = $('layer-zone-mo');
  if (m.zone && zone) {
    zone.classList.add('dct-map-zone');
    const t = $('zone-text');
    if (t) t.textContent = m.zone.label;
  } else zone?.remove();
  const pin = $('layer-pin-ro');
  if (m.pin && pin) pin.classList.add('dct-map-pin');
  else pin?.remove();
  return svg;
}

/** Bản đồ M (T-080, T-113) và cảnh mở bản đồ của Chỉ Cổng (T-081, `reveal`). Sơ đồ, không dùng tọa độ thật. */
export class MapScreen {
  readonly el = h('div', 'dc-screen dct-map');
  private closed = false;
  private selected: MapNodeId | null = null;
  private readonly model: MapModel;
  private readonly info = h('p', 'dct-map-info');
  private readonly svg: SVGSVGElement;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && !e.repeat && !this.closed) {
      e.preventDefault();
      this.close();
    }
  };

  constructor(state: GameState, private readonly deps: MapScreenDeps) {
    const reveal = deps.reveal !== undefined;
    const m = mapModel(state);
    this.model = m;
    if (reveal) this.el.classList.add('is-reveal');
    const paper = h('div', 'dct-paper');
    const head = h('header', 'dct-head dct-map-head');
    const titles = h('div', 'dct-titles');
    titles.append(h('span', 'dct-kicker', 'DẤU CHÂN VẠN GIỚI'), h('h1', 'dct-title', 'Bản đồ'));
    head.append(titles);
    if (!reveal) head.append(button('M / Esc · Đóng', 'dct-btn dct-small', () => this.close()));

    const body = h('div', 'dct-map-body');
    this.svg = buildMap(m, reveal);
    body.append(this.svg);
    this.wire();

    const foot = h('footer', 'dct-map-foot');
    foot.append(this.info, h('p', 'dct-map-caption', m.caption));
    paper.append(head, body, foot);
    this.el.append(paper);
    this.select(m.nodes.find((n) => n.here)?.id ?? null);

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

  /** Gắn sự kiện bấm/phím cho từng nút theo vùng bấm `hit-*`. Bấm hoặc Enter/Space chọn nút và hiện giới thiệu. */
  private wire(): void {
    for (const n of this.model.nodes) {
      const g = this.svg.querySelector(`#node-${n.id}`);
      if (!g) continue;
      g.addEventListener('click', () => this.select(n.id));
      g.addEventListener('keydown', (ev) => {
        const e = ev as KeyboardEvent;
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter') {
          e.preventDefault();
          e.stopPropagation();
          this.select(n.id);
        }
      });
    }
  }

  /** Chọn một nút: vùng bấm sáng lên, dòng giới thiệu cập nhật. null = bỏ chọn. */
  select(id: MapNodeId | null): void {
    this.selected = id;
    for (const n of this.model.nodes) this.svg.querySelector(`#hit-${n.id}`)?.classList.toggle('is-selected', n.id === id);
    const node = this.model.nodes.find((n) => n.id === id);
    this.info.textContent = node ? mapNodeLine(node) : 'Bấm vào một nơi để xem.';
  }

  get selectedNode(): MapNodeId | null {
    return this.selected;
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
