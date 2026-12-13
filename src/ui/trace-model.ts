import { ENCOUNTERS } from '../core/data/encounters';
import { FLAG_BAC_BAI_DA, FLAG_CHI_CONG_XONG, FLAG_MO_LUONG_MUA } from '../core/data/flags';
import { FLAG_NANG_CAP_DAU, TICKET_REWARD_ID } from '../core/data/npcs';
import { SPECIES } from '../core/data/species';
import { traceView } from '../core/state/trace-view';
import type { TraceButton, TraceView } from '../core/state/trace-view';
import type { GameState, PersistentState } from '../core/state/types';

// T-080. View-model thuần cho màn Đài Dò Vết và bản đồ M. Không đọc DOM, không đổi state.

export const NOTE_TICKET = 'Vé chỉ sinh dấu vết. Bạn vẫn phải tự tìm, đánh thắng và thuần hóa.';

export interface DaiCard {
  id: 'mo' | 'ro';
  title: string;
  text: string;
  /** Dấu vết đang theo hoặc vừa hoàn thành thuộc loại này. */
  active: boolean;
}

export interface DaiButton {
  kind: TraceButton;
  label: string;
  enabled: boolean;
  /** Lý do khi nút tắt. */
  why: string;
}

export interface DaiModel {
  tickets: number;
  ticketLine: string;
  cards: [DaiCard, DaiCard];
  button: DaiButton;
  /** Một dòng lịch sử (kết quả gần nhất); null khi chưa từng dò. */
  history: string | null;
  speciesName: string | null;
}

const QUALITY_NAME = { mo: 'Dấu mờ', ro: 'Dấu rõ' } as const;
const BUTTONS: Record<TraceButton, { label: string; enabled: boolean }> = {
  'do-vet': { label: 'Dò vết ×1', enabled: true },
  'xem-dau': { label: 'Xem dấu vết', enabled: true },
  'hoan-thanh': { label: 'Dấu đã hoàn thành', enabled: false },
  'het-ve': { label: 'Dò vết ×1', enabled: false },
};

/** Vùng điểm gặp của cuộc săn Cú La Bàn (T-079). */
const HUNT_REGION = 'Bãi Đá Chỉ Phương';

/**
 * Lý do khi hết vé. Đã nâng cấp lần đầu mà chưa nhận vé (bản lưu cũ, Diệp bù vé khi gặp): bảo gặp Diệp.
 * Chưa nâng cấp: nói điều kiện nhận vé. Đã nhận vé rồi thì không còn nguồn vé nào để chỉ.
 */
function hetVeWhy(state: GameState): string {
  const p = state.persistent;
  if (!p.flags.includes(FLAG_NANG_CAP_DAU)) return 'Hết Vé Dò Vết. Diệp sẽ trao vé khi bạn nâng Nấm Ô lần đầu.';
  return p.claimedRewardIds.includes(TICKET_REWARD_ID) ? 'Hết Vé Dò Vết.' : 'Hết Vé Dò Vết. Gặp Diệp để nhận vé.';
}

export function daiModel(state: GameState, v: TraceView = traceView(state)): DaiModel {
  const last = v.current ?? v.history[v.history.length - 1] ?? null;
  const btn = BUTTONS[v.button];
  let history: string | null = null;
  if (last) {
    const tail = v.current
      ? v.current.quality === 'mo' ? `Manh mối ${v.current.inspected}/${v.current.total}` : 'Điểm gặp đã ghim'
      : 'Đã hoàn thành';
    history = `${QUALITY_NAME[last.quality]} · ${last.speciesName} · ${HUNT_REGION} · ${tail}`;
  }
  return {
    tickets: v.tickets,
    ticketLine: `Vé Dò Vết × ${v.tickets}`,
    cards: [
      { id: 'mo', title: `Dấu mờ · ${v.odds.mo}%`, text: 'Khoanh vùng, xem hai manh mối', active: last?.quality === 'mo' },
      { id: 'ro', title: `Dấu rõ · ${v.odds.ro}%`, text: 'Ghim thẳng điểm gặp', active: last?.quality === 'ro' },
    ],
    button: { kind: v.button, label: btn.label, enabled: btn.enabled, why: v.button === 'het-ve' ? hetVeWhy(state) : '' },
    history,
    speciesName: v.target?.speciesName ?? null,
  };
}

// ---- Bản đồ M ----

export type MapNodeId = 'tram' | 'loi-re' | 'mua-nguoc' | 'bai-da' | 'dai' | 'bien-treo';

export type MapNodeStatus = 'here' | 'da-toi' | 'chua-toi' | 'chua-mo';

export interface MapNode {
  id: MapNodeId;
  label: string;
  /** Mờ vì chưa mở lối. */
  dim: boolean;
  here: boolean;
  /** Đã tới (suy từ bản lưu, xem `visitedNodes`): hiện Cờ Dấu Chân. */
  visited: boolean;
  status: MapNodeStatus;
  /** Một câu giới thiệu khi bấm vào nút (T-113). */
  blurb: string;
}

export interface MapModel {
  nodes: MapNode[];
  /** Các đoạn đường mực theo thứ tự nối; `dim` khi đoạn đó chưa mở. */
  edges: Array<{ from: MapNodeId; to: MapNodeId; dim: boolean }>;
  /** Vùng khoanh nét đứt quanh Bãi Đá (dấu mờ chưa đủ manh mối). */
  zone: { around: MapNodeId; label: string } | null;
  /** Ghim điểm gặp (dấu rõ hoặc đã đủ manh mối). */
  pin: { at: MapNodeId; label: string } | null;
  bienTreo: boolean;
  caption: string;
}

/** Nút trên bản đồ M (T-108 B, tọa độ nằm trong SVG theo id `node-<id>`). */
const LAYOUT: Array<{ id: MapNodeId; label: string; blurb: string }> = [
  { id: 'tram', label: 'Trạm Giao Giới', blurb: 'Nơi nghỉ chân đầu tiên, có Diệp và Đài Dò Vết.' },
  { id: 'loi-re', label: 'Lối Rễ', blurb: 'Rừng rễ phía trước Trạm, có dấu vết, Nấm Ô và luồng mưa ngược.' },
  { id: 'mua-nguoc', label: 'Đường Mưa Ngược', blurb: 'Đường qua luồng mưa ngược, cần Che Mưa mới mở được.' },
  { id: 'bai-da', label: 'Bãi Đá Chỉ Phương', blurb: 'Nơi Cú La Bàn dừng chân, có lối lên Đài Quan Sát.' },
  { id: 'dai', label: 'Đài Quan Sát', blurb: 'Dùng Chỉ Cổng ở đây để tìm lối kế tiếp.' },
  { id: 'bien-treo', label: 'Biển Treo', blurb: 'Cổng vừa lộ. Đoàn sơ tán vẫn còn ở đó.' },
];
const ORDER: MapNodeId[] = ['tram', 'loi-re', 'mua-nguoc', 'bai-da', 'dai', 'bien-treo'];
const HERE: Record<string, MapNodeId> = { 'tram-giao-gioi': 'tram', 'loi-re': 'loi-re', 'bai-da-chi-phuong': 'bai-da' };
const STATUS_TEXT: Record<MapNodeStatus, string> = { here: 'Bạn ở đây', 'da-toi': 'Đã tới', 'chua-toi': 'Chưa tới', 'chua-mo': 'Chưa mở lối' };

/** Dòng mô tả khi bấm một nút: tên, trạng thái, một câu giới thiệu. */
export function mapNodeLine(n: MapNode): string {
  return `${n.label} · ${STATUS_TEXT[n.status]}. ${n.blurb}`;
}

/**
 * Các nút bản đồ đã tới, suy từ bản lưu (không thêm trường nào vào bản lưu). Vùng hiện tại và điểm hồi luôn tính;
 * mỗi vùng khác tính khi có dấu vết đã đi qua: điểm gặp của vùng đã thuần hóa (`tamed:<id>`), manh mối đã xem
 * (Lối Rễ), luồng mưa đã mở, Chỉ Cổng đã dùng (cần tới Bãi Đá và Đài), hay Dựng Bậc / Hạt Mưa trên gờ (Bãi Đá). Một lần ghé mà không làm gì thì chưa ghi nhận.
 */
export function visitedNodes(p: PersistentState): MapNodeId[] {
  const seen = new Set<MapNodeId>(['tram']);
  const add = (id: MapNodeId | undefined): void => {
    if (id) seen.add(id);
  };
  add(HERE[p.regionId]);
  add(HERE[p.checkpointId]);
  for (const e of Object.values(ENCOUNTERS)) if (p.flags.includes(`tamed:${e.id}`)) add(HERE[e.regionId]);
  if (p.quest.completedSteps.some((x) => x.startsWith('inspect:')) || p.flags.includes(FLAG_MO_LUONG_MUA)) add('loi-re');
  if (p.flags.includes(FLAG_CHI_CONG_XONG)) {
    add('loi-re');
    add('bai-da');
    add('dai');
  }
  // Dựng Bậc ở Gờ Đá (cờ bậc) hay đã nhặt Hạt Mưa trên gờ: chỉ có thể xảy ra ở Bãi Đá (T-130 G3).
  if (p.flags.includes(FLAG_BAC_BAI_DA) || p.claimedRewardIds.includes('go-da-hat-mua')) add('bai-da');
  if (seen.has('bai-da')) {
    add('loi-re'); // chỉ tới Bãi Đá được qua Lối Rễ
    add('mua-nguoc'); // và qua đường mưa ngược
  }
  return ORDER.filter((id) => seen.has(id));
}

export function mapModel(state: GameState): MapModel {
  const p = state.persistent;
  const v = traceView(state);
  const rain = p.flags.includes(FLAG_MO_LUONG_MUA);
  const bien = p.flags.includes(FLAG_CHI_CONG_XONG);
  const here = HERE[p.regionId] ?? null;
  const cur = v.current;
  const open = cur !== null && (cur.quality === 'ro' || cur.inspected >= cur.total);
  const visited = visitedNodes(p);
  const nodes: MapNode[] = LAYOUT.filter((n) => n.id !== 'bien-treo' || bien).map((n) => {
    const dim = n.id === 'mua-nguoc' && !rain;
    const isHere = n.id === here;
    const seen = isHere || visited.includes(n.id);
    return { ...n, dim, here: isHere, visited: seen, status: isHere ? 'here' : dim ? 'chua-mo' : seen ? 'da-toi' : 'chua-toi' };
  });
  const ids = nodes.map((n) => n.id);
  const edges = ORDER.slice(0, -1).flatMap((from, i) => {
    const to = ORDER[i + 1]!;
    return ids.includes(from) && ids.includes(to) ? [{ from, to, dim: (from === 'loi-re' || to === 'mua-nguoc' || from === 'mua-nguoc') && !rain }] : [];
  });
  let caption = 'Chưa có dấu vết nào. Dùng Vé Dò Vết ở Đài Dò Vết tại Trạm.';
  if (cur) caption = cur.quality === 'mo' && !open
    ? `Dấu mờ · ${cur.speciesName} · xem hai manh mối (${cur.inspected}/${cur.total})`
    : `${cur.quality === 'ro' ? 'Dấu rõ' : 'Dấu mờ'} · ${cur.speciesName} · điểm gặp đã ghim`;
  else if (v.button === 'hoan-thanh') caption = 'Dấu vết đã hoàn thành.';
  if (bien) caption = 'Cổng Biển Treo đã lộ. Đoàn sơ tán vẫn còn ở đó.';
  return {
    nodes,
    edges,
    zone: cur && !open ? { around: 'bai-da', label: `Manh mối ${cur.inspected}/${cur.total}` } : null,
    pin: cur && open ? { at: 'bai-da', label: 'Điểm gặp' } : null,
    bienTreo: bien,
    caption,
  };
}

// ---- Cảnh Chỉ Cổng và kết demo (T-081) ----

/** Lời ghi âm của Nhạn (GDD-NARRATIVE, cảnh Đài quan sát). */
export const NHAN_RECORDING = 'Nếu ai tìm được đường này, hãy qua Biển Treo. Đoàn sơ tán vẫn còn ở đây.';

export interface KetDemoModel {
  pets: string[];
  gate: string;
}

/** Pet đã thuần hóa (không tính pet mượn) và cổng vừa phát hiện. */
export function ketDemoModel(state: GameState): KetDemoModel {
  return {
    pets: state.persistent.pets.filter((x) => !x.isLoan).map((x) => `${SPECIES[x.speciesId]?.name ?? x.speciesId} · Lv. ${x.level}`),
    gate: 'Cổng Biển Treo vừa được phát hiện',
  };
}
