import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import type { DispatchOutcome } from '../game/session';
import { daiModel, NOTE_TICKET } from './trace-model';
import type { DaiModel } from './trace-model';
import { button, h } from './dom';

export interface DaiDoVetDeps {
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  /** Mở bản đồ M (màn Đài đã đóng trước đó). */
  onOpenMap: () => void;
  onClose: () => void;
}

const SPIN_MS = 1500;
/** Góc giữa cung dấu mờ (252°) và dấu rõ (108°), tính từ đỉnh theo chiều kim đồng hồ. */
const CENTER = { mo: 126, ro: 306 } as const;
const OWL_SVG = `<svg viewBox="0 0 260 330" role="img" aria-label="Cú La Bàn" xmlns="http://www.w3.org/2000/svg">
<ellipse cx="130" cy="312" rx="92" ry="14" fill="#77513f" opacity=".22"/>
<path d="M44 150Q30 96 62 62Q92 36 130 54Q168 36 198 62Q230 96 216 150L246 232L204 224Q202 282 172 302L176 314H150L140 298H120L110 314H84L88 300Q58 282 56 224L14 232Z" fill="#8a5a3c" stroke="#4c3540" stroke-width="5" stroke-linejoin="round"/>
<path d="M58 150Q44 100 80 80Q106 68 130 90Q154 68 180 80Q216 100 202 150L190 178H70Z" fill="#fff3d6"/>
<path d="M52 66L40 36L82 54Z M208 66L220 36L178 54Z" fill="#6d4830" stroke="#4c3540" stroke-width="4" stroke-linejoin="round"/>
<circle cx="98" cy="118" r="25" fill="#fff9ea" stroke="#4c3540" stroke-width="4"/><circle cx="162" cy="118" r="25" fill="#fff9ea" stroke="#4c3540" stroke-width="4"/>
<circle cx="104" cy="118" r="14" fill="#3a2a3f"/><circle cx="168" cy="118" r="14" fill="#3a2a3f"/>
<circle cx="109" cy="112" r="5" fill="#fff9ea"/><circle cx="173" cy="112" r="5" fill="#fff9ea"/>
<path d="M118 142L130 164L142 142L130 150Z" fill="#ffd54a" stroke="#6d4830" stroke-width="3" stroke-linejoin="round"/>
<ellipse cx="130" cy="232" rx="52" ry="50" fill="#dab48b"/>
<circle cx="130" cy="232" r="30" fill="#594150" stroke="#ffd54a" stroke-width="4"/>
<path d="M144 206L136 232L122 258L128 232Z" fill="#ffd54a"/><path d="M130 216L126 230L120 252L134 236Z" fill="#fff6c3"/>
</svg>`;

/** Màn Đài Dò Vết (T-080, phương án A của T-084): dựng một lần, `sync()` cập nhật chữ và trạng thái. */
export class DaiDoVetScreen {
  readonly el = h('div', 'dc-screen dct-dai');
  private state: GameState;
  private locked = false;
  private spinning = false;
  private closed = false;
  private message = '';
  private timer: number | undefined;

  private readonly disc = h('div', 'dct-disc');
  private readonly cardMo = h('div', 'dct-card dct-card-mo');
  private readonly cardRo = h('div', 'dct-card dct-card-ro');
  private readonly ticket = h('p', 'dct-ticket');
  private readonly actionBtn = button('', 'dct-btn dct-act', () => this.onAction());
  private readonly why = h('p', 'dct-why');
  private readonly history = h('p', 'dct-history');
  private readonly status = h('p', 'dct-status');
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && !e.repeat && !this.closed) {
      e.preventDefault();
      this.close();
    }
  };

  constructor(state: GameState, private readonly deps: DaiDoVetDeps) {
    this.state = state;
    const head = h('header', 'dct-head');
    const titles = h('div', 'dct-titles');
    titles.append(h('span', 'dct-kicker', 'DẤU CHÂN VẠN GIỚI'), h('h1', 'dct-title', 'Đài Dò Vết'));
    const mapBtn = button('M · Mở bản đồ', 'dct-btn dct-small', () => this.openMap());
    const closeBtn = button('Esc · Đóng', 'dct-btn dct-small', () => this.close());
    const tools = h('div', 'dct-tools');
    tools.append(mapBtn, closeBtn);
    head.append(titles, tools);

    const owl = h('div', 'dct-owl');
    const art = h('div', 'dct-owl-art');
    art.innerHTML = OWL_SVG; // hằng số tĩnh, không chứa dữ liệu người dùng
    owl.append(art, h('p', 'dct-owl-name', 'Cú La Bàn'), h('p', 'dct-owl-quote', '“Lắng nghe những dấu chân xa…”'));

    const stage = h('div', 'dct-stage');
    const wrap = h('div', 'dct-disc-wrap');
    const star = h('div', 'dct-star', '✦');
    this.disc.append(star);
    wrap.append(this.disc, h('div', 'dct-pointer'));
    stage.append(wrap);

    const cards = h('div', 'dct-cards');
    cards.append(this.cardMo, this.cardRo);

    const main = h('main', 'dct-main');
    main.append(owl, stage, cards);

    const foot = h('div', 'dct-foot');
    const act = h('div', 'dct-actbox');
    act.append(this.ticket, this.actionBtn, this.why);
    const hist = h('div', 'dct-histbox');
    hist.append(h('b', 'dct-hist-title', 'Lịch sử'), this.history);
    foot.append(act, hist);

    const note = h('p', 'dct-note', NOTE_TICKET);
    this.el.append(head, main, foot, this.status, note);
    window.addEventListener('keydown', this.onKey);
    this.sync(false);
  }

  update(state: GameState, events: readonly GameEvent[]): void {
    this.state = state;
    const rolled = events.some((e) => e.kind === 'trace-rolled');
    this.message = '';
    if (rolled) {
      // Kết quả đã lưu trước khi vào đây (session ghi xong rồi mới thông báo); chỉ còn hoạt cảnh.
      this.spinning = true;
      this.locked = true;
      this.sync(true);
      window.clearTimeout(this.timer);
      this.timer = window.setTimeout(() => {
        this.spinning = false;
        this.locked = false;
        this.sync(false);
      }, SPIN_MS);
      return;
    }
    if (!this.spinning) this.locked = false;
    this.sync(false);
  }

  close(): void {
    if (this.closed) return;
    this.dispose();
    this.deps.onClose();
  }

  openMap(): void {
    if (this.closed) return;
    this.dispose();
    this.deps.onOpenMap();
  }

  dispose(): void {
    if (this.closed) return;
    this.closed = true;
    window.clearTimeout(this.timer);
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }

  private onAction(): void {
    const m = daiModel(this.state);
    if (this.locked || !m.button.enabled) return;
    if (m.button.kind === 'xem-dau') {
      this.openMap();
      return;
    }
    if (m.button.kind !== 'do-vet') return;
    this.locked = true;
    this.message = '';
    this.sync(false);
    void this.deps.dispatch({ kind: 'RollTrace' }).then((o) => {
      if (this.closed || o.status === 'applied') return;
      this.locked = false;
      this.message = o.reason;
      this.sync(false);
    });
  }

  private card(el: HTMLElement, c: DaiModel['cards'][number], reveal: boolean): void {
    el.replaceChildren(h('b', 'dct-card-title', c.title), h('span', 'dct-card-text', c.text));
    el.classList.toggle('is-active', reveal && c.active);
  }

  private sync(startSpin: boolean): void {
    const m = daiModel(this.state);
    const reveal = !this.spinning;
    this.card(this.cardMo, m.cards[0], reveal);
    this.card(this.cardRo, m.cards[1], reveal);
    this.ticket.textContent = m.ticketLine;
    this.history.textContent = m.history ?? 'Chưa có kết quả nào.';
    const b = m.button;
    this.actionBtn.textContent = this.spinning ? 'Đang dò…' : this.locked && b.kind === 'do-vet' ? 'Đang dò…' : b.kind === 'hoan-thanh' ? '✓ ' + b.label : b.label;
    this.actionBtn.disabled = this.locked || !b.enabled;
    this.actionBtn.classList.toggle('is-done', b.kind === 'hoan-thanh');
    this.why.textContent = b.why;
    this.why.hidden = b.why === '';
    this.status.textContent = this.message;
    this.status.hidden = this.message === '';
    // Đĩa: dừng ở cung của kết quả gần nhất.
    const q = m.cards[0].active ? 'mo' : m.cards[1].active ? 'ro' : null;
    const final = q ? 1080 - CENTER[q] : 0;
    if (startSpin) {
      this.disc.style.transition = 'none';
      this.disc.style.transform = 'rotate(0deg)';
      void this.disc.offsetWidth;
    }
    this.disc.style.transition = startSpin ? `transform ${SPIN_MS - 100}ms cubic-bezier(.15,.7,.2,1)` : 'none';
    this.disc.style.transform = `rotate(${final}deg)`;
    this.disc.classList.toggle('is-spinning', this.spinning);
  }
}
