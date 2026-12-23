import type { BattleEvent, BattleState, Slot } from '../core/combat/types';
import { describeEvent, foldEvents, roundCallouts } from './battle-model';

// T-155. HUD trận theo nhịp sân. Khi chốt vòng, luật đã giải xong cả vòng nhưng sân 3D còn diễn 2,5–4 s. HUD giữ một
// "vòng đang diễn": trạng thái trước vòng cùng tập chỉ số sự kiện mà sân đã diễn (đòn đã trúng, gai đã mọc, giáp đã vỡ).
// Thứ hiển thị là trạng thái trước vòng gấp các sự kiện đó; sân diễn xong thì HUD về trạng thái thật (ý định vòng sau,
// hiệu ứng mới). Hàm thuần, không DOM, không đồng hồ: bên gọi đưa mốc và giờ vào.

/** Một vòng đã giải mà sân chưa diễn xong. `shown[i]`: sân đã diễn sự kiện `i`. */
export interface PacedRound {
  readonly before: BattleState;
  readonly events: readonly BattleEvent[];
  readonly shown: readonly boolean[];
}

export function startPace(before: BattleState, events: readonly BattleEvent[]): PacedRound {
  return { before, events, shown: events.map(() => false) };
}

/** Đánh dấu các sự kiện sân vừa diễn. `fresh`: chỉ số mới hiện, tăng dần (bỏ chỉ số sai, lặp hoặc đã hiện). */
export function markShown(p: PacedRound, indices: Iterable<number>): { pace: PacedRound; fresh: number[] } {
  const shown = [...p.shown];
  const fresh: number[] = [];
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= shown.length || shown[i]) continue;
    shown[i] = true;
    fresh.push(i);
  }
  if (fresh.length === 0) return { pace: p, fresh };
  return { pace: { ...p, shown }, fresh: fresh.sort((a, b) => a - b) };
}

/** Chỉ số sự kiện sân chưa diễn, tăng dần. */
export function unshown(p: PacedRound): number[] {
  return p.shown.flatMap((s, i) => (s ? [] : [i]));
}

/**
 * Bản chụp trận HUD đang hiển thị: trạng thái trước vòng gấp các sự kiện đã diễn theo thứ tự chỉ số. Gấp tập con (không
 * phải tiền tố) để ô trúng sau của một đòn diện rộng không phải chờ khung gục của pet trúng trước (sân cho mọi ô trúng cùng lúc).
 */
export function pacedBattle(p: PacedRound): BattleState {
  return foldEvents(p.before, p.events.filter((_, i) => p.shown[i]));
}

/** Câu nhật ký của các sự kiện `indices` (theo thứ tự đưa vào). Tên lấy từ trạng thái trước vòng, như nhật ký cả vòng. */
export function paceLines(p: PacedRound, indices: readonly number[]): string[] {
  const shifted = new Set<Slot>(p.events.flatMap((e) => (e.kind === 'doi-giai-doan' ? [e.enemySlot] : [])));
  const out: string[] = [];
  for (const i of indices) {
    const e = p.events[i];
    const s = e ? describeEvent(p.before, e, shifted) : null;
    if (s) out.push(s);
  }
  return out;
}

/** Chữ nổi (Khắc hệ!, Vỡ giáp!, Giai đoạn 2!) của các sự kiện `indices`. */
export function paceCallouts(p: PacedRound, indices: readonly number[]): Array<{ enemySlot: Slot; text: string }> {
  return roundCallouts(indices.flatMap((i) => (p.events[i] ? [p.events[i]] : [])));
}

/** Thời gian sống của một chữ nổi (ms). Cũng là thời lượng hoạt ảnh `dcb-callout` (biến CSS `--dcb-callout-ms`, xem `calloutStyle`). */
export const CALLOUT_MS = 2000;
/** Phần rõ nét của hoạt ảnh: hiện đủ từ 12% tới 85% thời gian sống (battle.css `@keyframes dcb-callout`; test đọc CSS để khớp). */
export const CALLOUT_READ_MS = Math.round(CALLOUT_MS * (0.85 - 0.12));

/** Biến CSS gắn lên từng phần tử chữ nổi để thời lượng hoạt ảnh luôn bằng thời gian sống `CALLOUT_MS`. */
export function calloutStyle(): Record<string, string> {
  return { '--dcb-callout-ms': `${CALLOUT_MS}ms` };
}

export interface Callout {
  readonly id: number;
  readonly slot: Slot;
  readonly text: string;
  /** Giờ hết hạn (cùng đơn vị với `now` bên gọi đưa vào, ms). */
  readonly until: number;
}

/**
 * Hàng chữ nổi trên thẻ địch. Mỗi lần hiện là một mục mới (id mới) để lớp DOM tạo phần tử mới và hoạt ảnh chạy lại từ đầu.
 * Chữ khác đến sau (kể cả khi chốt vòng kế ngay) xếp thêm vào hàng, không đè mất chữ trước: mỗi mục sống đủ `CALLOUT_MS`.
 * Cùng chữ trên cùng ô địch thì mục mới thay mục cũ (chữ vẫn liền mạch, chỉ nảy lại), để ba đòn khắc hệ không thành ba nhãn.
 */
export class CalloutQueue {
  private items: Callout[] = [];
  private nextId = 1;

  push(slot: Slot, text: string, now: number): Callout {
    const c: Callout = { id: this.nextId++, slot, text, until: now + CALLOUT_MS };
    this.items = this.items.filter((x) => x.until > now && !(x.slot === slot && x.text === text));
    this.items.push(c);
    return c;
  }

  /** Các mục còn sống lúc `now`, theo thứ tự đến; bỏ mục đã hết hạn. */
  live(now: number): Callout[] {
    this.items = this.items.filter((x) => x.until > now);
    return [...this.items];
  }

  /** Hạn sớm nhất trong các mục đang giữ (để hẹn lần dọn kế tiếp); null khi hàng trống. */
  nextExpiry(): number | null {
    return this.items.length === 0 ? null : Math.min(...this.items.map((x) => x.until));
  }

  clear(): void {
    this.items = [];
  }
}
