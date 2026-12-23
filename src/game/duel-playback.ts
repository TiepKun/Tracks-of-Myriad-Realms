import type { DuelEvent, DuelState } from '../core/duel';
import type { PetUid } from '../core/ids';

// T-159. Diễn một lượt 1v1: đổi danh sách DuelEvent thành các nhịp nối tiếp. Trạng thái hiển thị (`shown`) chỉ đổi đúng
// lúc trúng đòn, nên thanh HP, chữ nổi và kết quả không bao giờ chạy trước hoạt ảnh. Thuần dữ liệu, không DOM, không đồng hồ.

export type DuelScene = 'ngoai' | 'hang';
export type Side = 'ta' | 'dich';

export interface Beat {
  /** Sự kiện chính, quyết định hoạt ảnh. */
  main: DuelEvent;
  /** Sự kiện áp vào `shown` khi nhịp chạy tới `hit`, gồm cả `main`. */
  events: DuelEvent[];
  dur: number;
  hit: number;
}

export interface FloatText { at: number; side: Side; text: string; kind: 'dau' | 'gai' | 'tin' }

/** Bản chụp cho sân vẽ một khung hình. Sân chỉ đọc. */
export interface DuelFrame {
  /** Đồng hồ của màn trận (giây). */
  t: number;
  scene: DuelScene;
  shown: Readonly<DuelState>;
  beat: Beat | null;
  /** Giây đã trôi trong nhịp hiện tại. */
  bt: number;
  /** Đã gục hẳn: không vẽ nữa cho tới khi con khác vào. */
  gone: Readonly<Record<Side, boolean>>;
  /** Khiên của pet ta còn đứng tới hết lượt. */
  guard: 'phong-thu' | 'ky-nang' | null;
  floats: readonly FloatText[];
}

/** Phần sân mà màn trận cần. Bản thật: src/render/duel/DuelStage.ts, main.ts nối. */
export interface DuelStageView {
  readonly el: HTMLElement;
  draw(frame: DuelFrame): void;
  dispose(): void;
}

/** [thời lượng, lúc áp sự kiện] theo giây. */
const TIMING: Partial<Record<DuelEvent['kind'], [number, number]>> = {
  'pet-phong-thu': [0.85, 0.35], 'dich-chuan-bi': [1.1, 0.6], 'dich-choang': [0.9, 0.3], 'phan-don': [0.8, 0.2],
  'doi-giai-doan': [1.5, 0.7], 'gai-dam': [0.8, 0.2], 'pet-guc': [0.8, 0.78], 'dich-guc': [0.95, 0.93], 'dich-vao': [0.85, 0.05],
};
const timing = (e: DuelEvent): [number, number] => {
  if (e.kind === 'pet-danh') return e.via === 'ky-nang' ? [1.95, 1.2] : [1.3, 0.55];
  if (e.kind === 'dich-danh') return [1.75, 1];
  if (e.kind === 'doi-pet') return e.reason === 'lenh' ? [1.4, 0.55] : [0.95, 0.1];
  return TIMING[e.kind] ?? [0, 0];
};
/** Sự kiện đi kèm nhịp ngay trước nó, áp cùng lúc trúng đòn. */
const RIDES: ReadonlySet<DuelEvent['kind']> = new Set(['mat-giap', 'vo-giap', 'cham-ghe', 'hieu-ung', 'gai-dat', 'gai-het']);

export function beatsOf(events: readonly DuelEvent[]): Beat[] {
  const out: Beat[] = [];
  for (const e of events) {
    const prev = out[out.length - 1];
    if (prev && RIDES.has(e.kind)) { prev.events.push(e); continue; }
    const [dur, hit] = timing(e);
    out.push({ main: e, events: [e], dur, hit });
  }
  return out;
}

const cloneShown = (d: DuelState): DuelState => structuredClone(d);

export class DuelPlayback {
  shown: DuelState;
  t = 0;
  beat: Beat | null = null;
  bt = 0;
  readonly gone: Record<Side, boolean> = { ta: false, dich: false };
  guard: DuelFrame['guard'] = null;
  floats: FloatText[] = [];
  private queue: Beat[] = [];
  private applied = false;
  /** Trạng thái thật sau lượt đang diễn; null khi trận đã kết thúc (phiên không còn giữ trận). */
  private target: DuelState | null = null;

  constructor(duel: DuelState, readonly scene: DuelScene) {
    this.shown = cloneShown(duel);
  }

  get busy(): boolean {
    return this.beat !== null || this.queue.length > 0;
  }

  play(events: readonly DuelEvent[], after: DuelState | null): void {
    if (this.busy) this.finish();
    this.queue = beatsOf(events);
    this.target = after;
    this.guard = null;
  }

  /** Tua tới cuối lượt: áp hết sự kiện còn lại. */
  finish(): void {
    if (this.beat && !this.applied) this.apply(this.beat, false);
    for (const b of this.queue) this.apply(b, false);
    this.queue = [];
    this.settle();
  }

  /** Trả true khi có gì đổi mà bảng HP cần vẽ lại. */
  update(dt: number): boolean {
    this.t += dt;
    this.floats = this.floats.filter((f) => this.t - f.at < 1.2);
    let changed = false;
    let left = dt;
    while (this.busy) {
      if (!this.beat) {
        this.beat = this.queue.shift()!;
        this.bt = 0;
        this.applied = false;
        changed = true;
      }
      const b = this.beat;
      const step = Math.min(left, Math.max(0, b.dur - this.bt));
      this.bt += step;
      left -= step;
      if (!this.applied && this.bt >= b.hit) {
        this.applied = true;
        this.apply(b, true);
        changed = true;
      }
      if (this.bt < b.dur) break;
      this.beat = null;
      if (this.queue.length === 0) {
        this.settle();
        changed = true;
      }
    }
    return changed;
  }

  frame(): DuelFrame {
    const { t, scene, shown, beat, bt, gone, guard, floats } = this;
    return { t, scene, shown, beat, bt, gone, guard, floats };
  }

  private settle(): void {
    this.beat = null;
    this.bt = 0;
    this.guard = null;
    if (this.target) this.shown = cloneShown(this.target);
    this.target = null;
  }

  private apply(b: Beat, live: boolean): void {
    for (const e of b.events) {
      this.fold(e);
      if (live) this.say(e);
    }
  }

  private float(side: Side, text: string, kind: FloatText['kind'], delay = 0): void {
    this.floats.push({ at: this.t + delay, side, text, kind });
  }

  private say(e: DuelEvent): void {
    switch (e.kind) {
      case 'pet-danh':
        this.float('dich', `${e.damage}`, 'dau');
        if (e.elementCounter) this.float('dich', 'Khắc hệ!', 'tin', 0.12);
        break;
      case 'vo-giap': this.float('dich', 'Vỡ giáp!', 'tin', 0.3); break;
      case 'phan-don': this.float('dich', `${e.damage}`, 'dau'); break;
      case 'dich-danh': this.float('ta', `${e.damage}`, 'dau'); break;
      case 'gai-dam': this.float('ta', `${e.damage}`, 'gai'); break;
      case 'doi-giai-doan': this.float('dich', 'Giai đoạn 2!', 'tin'); break;
      case 'dich-choang': this.float('dich', 'Choáng!', 'tin'); break;
      default:
    }
  }

  private fighter(uid: PetUid): { hp: number; focus: number } | undefined {
    return Object.hasOwn(this.shown.fighters, uid) ? (this.shown.fighters[uid] as { hp: number; focus: number }) : undefined;
  }

  private fold(e: DuelEvent): void {
    const s = this.shown;
    const foe = 'foeIndex' in e ? s.foes[e.foeIndex] : undefined;
    switch (e.kind) {
      case 'doi-pet': s.active = e.toUid; s.phase = 'lap-lenh'; this.gone.ta = false; break;
      case 'gai-dam':
      case 'dich-danh':
      case 'cham-ghe': { const f = this.fighter(e.uid); if (f) f.hp = e.hp; break; }
      case 'gai-dat': s.spikes = e.turns; break;
      case 'gai-het': s.spikes = 0; break;
      case 'pet-danh': { const f = this.fighter(e.uid); if (f) f.focus = e.focus; if (foe) foe.hp = e.foeHp; break; }
      case 'pet-phong-thu': { const f = this.fighter(e.uid); if (f) f.focus = e.focus; this.guard = e.via; break; }
      case 'phan-don': if (foe) foe.hp = e.foeHp; break;
      case 'mat-giap': if (foe) foe.armor = e.armor; break;
      case 'vo-giap': if (foe) foe.exposedPct = Math.max(foe.exposedPct, 150); break;
      case 'doi-giai-doan': if (foe) { foe.phase = 2; foe.armor = e.armor; } break;
      case 'pet-guc': this.gone.ta = true; break;
      case 'dich-guc': this.gone.dich = true; break;
      case 'dich-vao': s.foeIndex = e.foeIndex; this.gone.dich = false; break;
      case 'y-dinh-moi': if (foe) foe.intentId = e.intentId; break;
      case 'thang':
      case 'thua': s.phase = e.kind; break;
      default:
    }
  }
}
