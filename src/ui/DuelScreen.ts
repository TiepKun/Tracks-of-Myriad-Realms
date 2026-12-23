import boFace from '../assets/duel/mat-bo-den.webp';
import cuFace from '../assets/duel/mat-cu-la-ban.webp';
import namFace from '../assets/duel/mat-nam-o.webp';
import ocFace from '../assets/duel/mat-oc-bac-thang.webp';
import type { DuelCommand, DuelState } from '../core/duel';
import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import { DuelPlayback } from '../game/duel-playback';
import type { DuelScene, DuelStageView } from '../game/duel-playback';
import type { DispatchOutcome } from '../game/session';
import { endNote, type EndNote } from './battle-model';
import { button, h } from './dom';
import { beatText, elementLabel, fighterOf, foeChips, foeName, foeOf, foesTitleOf, intentText, moveRows, petNameOf, teamRows } from './duel-model';

const FACES: Readonly<Record<string, string>> = { 'bo-den': boFace, 'cu-la-ban': cuFace, 'nam-o': namFace, 'oc-bac-thang': ocFace };
const SVG = 'http://www.w3.org/2000/svg';
type IconPath = readonly [d: string, mode: 'fill' | 'stroke', color?: string];
const ICONS = {
  chieu: ['0 0 30 30', [['M17 2L6 17h8l-2 11L24 12h-8Z', 'fill']]],
  doi: ['0 0 30 30', [['M4 11h18l-5-6M26 19H8l5 6', 'stroke']]],
  danh: ['0 0 36 36', [['M4 30C14 26 26 16 32 4C28 20 20 30 4 30Z', 'fill', '#fff']]],
  'ky-nang': ['0 0 36 36', [['M18 0L23 13L36 18L23 23L18 36L13 23L0 18L13 13Z', 'fill', '#ff7a3c'], ['M18 13L23 18L18 23L13 18Z', 'fill', '#fff']]],
  thu: ['0 0 36 36', [['M18 2L32 7V18C32 27 25 32 18 35C11 32 4 27 4 18V7Z', 'fill', '#7fe0a0']]],
  bao: ['0 0 22 22', [['M11 1L21 20H1Z', 'fill', '#fff'], ['M11 7v7M11 16v2', 'stroke', '#d8344a']]],
} as const satisfies Record<string, readonly [string, readonly IconPath[]]>;

function icon(id: keyof typeof ICONS): SVGSVGElement {
  const [box, paths] = ICONS[id];
  const s = document.createElementNS(SVG, 'svg');
  s.setAttribute('viewBox', box);
  s.setAttribute('class', 'dcd-ic');
  s.setAttribute('aria-hidden', 'true');
  for (const [d, mode, color = 'currentColor'] of paths as readonly IconPath[]) {
    const p = document.createElementNS(SVG, 'path');
    p.setAttribute('d', d);
    p.setAttribute('class', `is-${mode}`);
    p.style.setProperty(mode, color);
    s.append(p);
  }
  return s;
}
function face(speciesId: string, cls: string): HTMLElement {
  const box = h('span', cls);
  const url = FACES[speciesId];
  if (url) {
    const img = h('img');
    img.src = url;
    img.alt = '';
    img.draggable = false;
    box.append(img);
  }
  return box;
}

export interface DuelScreenDeps {
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  stage: DuelStageView;
  scene: DuelScene;
  /** Người chơi bấm Tiếp tục sau khi trận kết thúc. */
  onDone: () => void;
}

interface Plate { root: HTMLElement; name: HTMLElement; tag: HTMLElement; elem: HTMLElement; fill: HTMLElement; lag: HTMLElement; hp: HTMLElement }
function plate(cls: string): Plate {
  const root = h('div', `dcd-plate ${cls}`);
  const head = h('div', 'dcd-head');
  const name = h('b', 'dcd-name');
  const tag = h('span', 'dcd-lv');
  const elem = h('span', 'dcd-el');
  head.append(name, tag, elem);
  const row = h('div', 'dcd-stat');
  const bar = h('div', 'dcd-bar');
  const lag = h('i', 'dcd-lag');
  const fill = h('i', 'dcd-fill');
  bar.append(lag, fill);
  const hp = h('span', 'dcd-hp');
  row.append(h('span', '', 'HP'), bar, hp);
  root.append(head, row);
  return { root, name, tag, elem, fill, lag, hp };
}
const setText = (el: HTMLElement, s: string): void => { if (el.textContent !== s) el.textContent = s; };
const pct = (a: number, b: number): string => `${Math.max(0, Math.min(100, (a / Math.max(1, b)) * 100))}%`;

/**
 * Màn trận 1v1 (T-159). Chỉ đọc trạng thái; mọi thay đổi đi qua `dispatch(SubmitTurn)`. Bảng HP theo `playback.shown`,
 * nên chỉ tụt khi đòn chạm; bảng kết quả chỉ mở khi diễn xong.
 */
export class DuelScreen {
  readonly el = h('div', 'dcd-screen');
  private duel: DuelState;
  private readonly playback: DuelPlayback;
  private menu: 'chinh' | 'chieu' | 'doi' = 'chinh';
  private cursor = 0;
  private locked = false;
  private message = '';
  private ended: { result: 'thang' | 'thua'; taming: boolean; note: EndNote } | null = null;
  private finished = false;
  private raf = 0;
  private last = 0;
  private wasBusy = false;

  private readonly foe = plate('is-foe');
  private readonly armor = h('div', 'dcd-armor');
  private readonly intent = h('div', 'dcd-intent');
  private readonly intentNote = h('div', 'dcd-note');
  private readonly chips = h('div', 'dcd-chips');
  private readonly own = plate('is-own');
  private readonly focus = h('div', 'dcd-pips');
  private readonly team = h('div', 'dcd-team');
  private readonly say = h('div', 'dcd-say');
  private readonly menuBox = h('div', 'dcd-menu');
  /** Nút nhỏ dưới bảng lệnh: tua khi đang diễn, quay lại khi đang chọn. */
  private readonly hint = button('', 'dcd-hint', () => this.pressHint());
  private readonly result = h('div', 'dcd-result');
  private readonly onKey = (e: KeyboardEvent): void => this.handleKey(e);
  private readonly onResize = (): void => this.fit();

  constructor(duel: DuelState, private readonly deps: DuelScreenDeps) {
    this.duel = duel;
    this.playback = new DuelPlayback(duel, deps.scene);
    const focusRow = h('div', 'dcd-stat is-focus');
    this.focus.append(h('i'), h('i'));
    focusRow.append(h('span', '', 'Tập trung'), this.focus);
    this.own.root.append(focusRow);
    this.foe.root.append(this.armor);
    const tr = h('div', 'dcd-corner is-tr');
    tr.append(this.foe.root, this.intent, this.intentNote, this.chips);
    const bl = h('div', 'dcd-corner is-bl');
    bl.append(this.team, this.own.root);
    const br = h('div', 'dcd-corner is-br');
    br.append(this.menuBox, this.hint);
    const top = h('div', 'dcd-corner is-top');
    top.append(this.say);
    const mid = h('div', 'dcd-corner is-mid');
    mid.append(this.result);
    this.result.hidden = true;
    this.say.setAttribute('aria-live', 'polite');
    this.el.append(deps.stage.el, tr, bl, br, top, mid);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('resize', this.onResize);
    this.fit();
    this.renderMenu();
    this.renderHud();
    this.last = performance.now();
    const loop = (now: number): void => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.25, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.tick(dt);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Số liệu chỉ đọc cho đầu dò e2e. */
  info(): { turn: number; phase: string; busy: boolean; menu: string; active: string; foeHp: number; ownHp: number } {
    const d = this.duel;
    return { turn: d.turn, phase: this.playback.shown.phase, busy: this.playback.busy, menu: this.menu, active: this.playback.shown.active, foeHp: foeOf(this.playback.shown).hp, ownHp: fighterOf(this.playback.shown, this.playback.shown.active)?.hp ?? 0 };
  }

  private tick(dt: number): void {
    const changed = this.playback.update(dt);
    const busy = this.playback.busy;
    if (changed) this.renderHud();
    if (busy !== this.wasBusy) {
      this.wasBusy = busy;
      if (!busy) this.turnShown();
      this.renderMenu();
    }
    this.deps.stage.draw(this.playback.frame());
  }

  /** Diễn xong một lượt: mở kết quả, hoặc bắt chọn pet thay, hoặc về bảng chính. */
  private turnShown(): void {
    this.menu = !this.ended && this.duel.phase === 'chon-pet' ? 'doi' : 'chinh';
    this.cursor = this.menu === 'doi' ? this.firstUsable() : 0;
    if (this.ended) this.showResult();
    this.renderHud();
  }

  /** Nhận kết quả mỗi lệnh đã áp (từ thông báo của session). */
  update(state: GameState, events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.kind === 'battle-ended') this.ended = { result: e.result, taming: events.some((x) => x.kind === 'taming-pending'), note: endNote(events) };
    }
    for (const e of events) {
      if (e.kind !== 'turn-resolved') continue;
      const after = state.session.duel ?? null;
      this.playback.play(e.events, after);
      if (after) this.duel = after;
      this.locked = false;
      this.message = '';
      this.renderMenu();
    }
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.onResize);
    this.deps.stage.dispose();
    this.el.remove();
  }

  private fit(): void {
    this.el.style.setProperty('--dcd-k', `${Math.min(window.innerWidth / 1280, window.innerHeight / 720)}`);
  }

  // ---------- lệnh ----------

  private get idle(): boolean {
    return !this.locked && !this.playback.busy && !this.ended;
  }

  private send(command: DuelCommand, error: string | null): void {
    if (!this.idle) return;
    if (error !== null) {
      this.message = error;
      this.renderMenu();
      return;
    }
    this.locked = true;
    this.message = '';
    this.renderMenu();
    void this.deps.dispatch({ kind: 'SubmitTurn', plan: { turn: this.duel.turn, command } }).then((o) => {
      if (o.status === 'applied') return; // update() đã chạy khi session phát thông báo
      this.locked = false;
      this.message = o.reason;
      this.renderMenu();
    });
  }

  private rows(): Array<{ cmd: DuelCommand; error: string | null }> {
    return this.menu === 'chieu' ? moveRows(this.duel) : this.menu === 'doi' ? teamRows(this.duel) : [];
  }
  private firstUsable(): number {
    return Math.max(0, this.rows().findIndex((r) => r.error === null));
  }

  private open(menu: 'chinh' | 'chieu' | 'doi'): void {
    if (!this.idle) return;
    if (this.duel.phase === 'chon-pet' && menu !== 'doi') return; // pet vừa gục: phải chọn pet khác
    this.menu = menu;
    this.message = '';
    this.cursor = menu === 'chinh' ? 0 : this.firstUsable();
    this.renderMenu();
  }

  private skip(): void {
    if (!this.playback.busy) return;
    this.playback.finish(); // tick kế tiếp mở lại bảng lệnh
    this.renderHud();
  }

  private pressHint(): void {
    if (this.playback.busy) this.skip();
    else this.open('chinh');
  }

  private finish(): void {
    if (this.finished || !this.ended || this.playback.busy) return;
    this.finished = true;
    this.dispose();
    this.deps.onDone();
  }

  private handleKey(e: KeyboardEvent): void {
    if (this.finished || e.ctrlKey || e.metaKey || e.altKey) return;
    const enter = e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space';
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    const known = enter || digit || ['KeyQ', 'Escape', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code);
    if (!known) return;
    e.preventDefault();
    if (e.repeat && !e.code.startsWith('Arrow')) return;
    if (this.playback.busy) {
      if (enter) this.skip();
      return;
    }
    if (this.ended) {
      if (enter) this.finish();
      return;
    }
    const back = e.code === 'Escape' || e.code === 'Backspace';
    const step = e.code === 'ArrowUp' || e.code === 'ArrowLeft' || (e.code === 'Tab' && e.shiftKey) ? -1 : e.code.startsWith('Arrow') || e.code === 'Tab' ? 1 : 0;
    if (this.menu === 'chinh') {
      if (digit?.[1] === '1') this.open('chieu');
      else if (digit?.[1] === '2' || e.code === 'KeyQ') this.open('doi');
      else if (step) { this.cursor = 1 - this.cursor; this.renderMenu(); }
      else if (enter) this.open(this.cursor === 0 ? 'chieu' : 'doi');
      return;
    }
    if (back || e.code === 'KeyQ') { this.open('chinh'); return; }
    const rows = this.rows();
    if (step) {
      this.cursor = (this.cursor + step + rows.length) % rows.length;
      this.message = '';
      this.renderMenu();
      return;
    }
    const row = rows[digit ? Number(digit[1]) - 1 : this.cursor];
    if (row) this.send(row.cmd, row.error);
  }

  // ---------- vẽ ----------

  private renderHud(): void {
    const d = this.playback.shown;
    const foe = foeOf(d);
    const me = fighterOf(d, d.active);
    const down = this.playback.gone.dich;
    setText(this.foe.name, foeName(foe));
    setText(this.foe.tag, d.foes.length > 1 ? `Địch ${d.foeIndex + 1}/${d.foes.length}` : '');
    this.element(this.foe.elem, foe.speciesId);
    this.bar(this.foe, foe.hp, foe.maxHp);
    const max = foe.armor === undefined ? 0 : Math.max(foe.armor, this.maxArmor.get(d.foeIndex) ?? 0);
    this.maxArmor.set(d.foeIndex, max);
    this.armor.hidden = max === 0;
    if (max > 0) this.armor.replaceChildren(h('span', '', 'Giáp Gai'), ...Array.from({ length: max }, (_, i) => h('i', i < (foe.armor ?? 0) ? 'is-on' : '')));
    const it = intentText(d);
    this.intent.hidden = down || d.phase === 'thang' || d.phase === 'thua';
    this.intent.classList.toggle('is-calm', !it.danger);
    const line = h('span');
    const now = this.playback.beat?.main.kind;
    const acting = now === 'dich-danh' || now === 'dich-chuan-bi';
    line.append(acting ? it.lead.replace('Sắp', 'Đang') : it.lead, h('b', '', it.name), it.tail);
    this.intent.replaceChildren(icon('bao'), line);
    this.intentNote.hidden = this.intent.hidden || !it.note;
    setText(this.intentNote, it.note ?? '');
    this.chips.replaceChildren(...(this.intent.hidden ? [] : foeChips(d).map((c) => h('span', '', c))));

    setText(this.own.name, petNameOf(d, d.active));
    setText(this.own.tag, me ? `Cấp ${me.level}` : '');
    if (me) {
      this.element(this.own.elem, me.speciesId);
      this.bar(this.own, me.hp, me.maxHp);
      [...this.focus.children].forEach((c, i) => c.classList.toggle('is-on', i < me.focus));
    }
    this.team.replaceChildren(...d.team.map((uid) => {
      const f = fighterOf(d, uid);
      const m = face(f?.speciesId ?? '', 'dcd-member');
      m.classList.toggle('is-active', uid === d.active);
      m.classList.toggle('is-down', (f?.hp ?? 0) <= 0);
      m.title = petNameOf(d, uid);
      const s = h('s');
      const u = h('u');
      u.style.width = pct(f?.hp ?? 0, f?.maxHp ?? 1);
      m.append(s, u);
      return m;
    }));

    const beat = this.playback.beat;
    const text = beat ? beatText(beat, d) : null;
    this.say.hidden = !text;
    if (text) {
      const s = h('span');
      s.append(text[0], h('b', '', text[1]), text[2]);
      this.say.replaceChildren(s);
    }
  }
  /** Số giáp lớn nhất từng thấy của mỗi địch, để vẽ ô giáp đã mất. */
  private readonly maxArmor = new Map<number, number>();

  private element(el: HTMLElement, speciesId: string): void {
    const label = elementLabel(this.duel, speciesId);
    el.hidden = !label;
    setText(el, label ?? '');
    el.dataset.species = speciesId;
  }

  private bar(p: Plate, hp: number, max: number): void {
    setText(p.hp, `${hp}/${max}`);
    p.fill.style.width = pct(hp, max);
    p.lag.style.width = pct(hp, max);
    p.fill.classList.toggle('is-low', hp / max <= 0.3);
  }

  private renderMenu(): void {
    const busy = !this.idle;
    this.menuBox.hidden = busy;
    this.hint.hidden = Boolean(this.ended) && !this.playback.busy;
    setText(this.hint, this.playback.busy ? 'Tua nhanh (Enter)' : this.message || (this.menu === 'chinh' ? '' : this.duel.phase === 'chon-pet' ? 'Chọn pet vào sân' : 'Quay lại (Esc)'));
    this.hint.classList.toggle('is-error', !busy && this.message !== '');
    if (busy) return;
    this.menuBox.className = `dcd-menu is-${this.menu}`;
    if (this.menu === 'chinh') {
      const mk = (cls: string, ic: 'chieu' | 'doi', label: string, key: string, to: 'chieu' | 'doi', i: number): HTMLButtonElement => {
        const b = button('', `dcd-btn ${cls}`, () => this.open(to));
        b.append(icon(ic), h('span', '', label), h('kbd', '', key));
        b.classList.toggle('is-hot', this.cursor === i);
        b.addEventListener('mouseenter', () => { if (this.cursor !== i) { this.cursor = i; this.markHot(); } });
        return b;
      };
      this.menuBox.replaceChildren(mk('is-moves', 'chieu', 'Ra chiêu', '1', 'chieu', 0), mk('is-swap', 'doi', 'Đổi pet', 'Q', 'doi', 1));
      return;
    }
    const rows = this.menu === 'chieu'
      ? moveRows(this.duel).map((r) => ({ ...r, art: icon(r.icon) as Element, right: r.value }))
      : teamRows(this.duel).map((r) => ({ ...r, art: face(r.speciesId, 'dcd-face') as Element, right: `${r.hp}/${r.maxHp}` }));
    this.menuBox.replaceChildren(...rows.map((r, i) => {
      const b = button('', 'dcd-row', () => { this.cursor = i; this.send(r.cmd, r.error); });
      const t = h('span', 'dcd-row-text', r.name);
      t.append(h('small', '', r.note));
      b.append(h('kbd', '', `${i + 1}`), r.art, t, h('span', 'dcd-row-value', r.right));
      b.classList.toggle('is-hot', this.cursor === i);
      b.classList.toggle('is-off', r.error !== null);
      b.setAttribute('aria-disabled', String(r.error !== null));
      b.addEventListener('mouseenter', () => { if (this.cursor !== i) { this.cursor = i; this.markHot(); } });
      return b;
    }));
  }

  private markHot(): void {
    [...this.menuBox.children].forEach((c, i) => c.classList.toggle('is-hot', i === this.cursor));
  }

  private showResult(): void {
    if (!this.ended || !this.result.hidden) return;
    const { result, taming, note } = this.ended;
    const names = foesTitleOf(this.duel);
    const text = result === 'thua' ? note.lose.text
      : taming ? `${names} không còn sức chống cự. Hãy xem nó cần gì.` : [`Bạn đã thắng ${names}.`, note.winExtra].filter(Boolean).join(' ');
    const b = button(result === 'thua' ? note.lose.button : 'Tiếp tục (Enter)', 'dcd-btn is-moves is-hot', () => this.finish());
    this.result.classList.toggle('is-lose', result === 'thua');
    this.result.replaceChildren(h('h2', '', result === 'thua' ? 'Thua trận' : 'Thắng trận!'), h('p', '', text), b);
    this.result.hidden = false;
  }
}
