import type { BattleEvent, BattleState, PetCommand } from '../core/combat/types';
import type { PetUid } from '../core/ids';
import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import type { DispatchOutcome } from '../game/session';
import {
  aliveUids, buildPlan, canUseSkill, commandLabel, cycleUid, describeEvents, effectLabels, endNote, enemyName, foldEvents, intentBanner, leadEnemy,
  nextUnassigned, petName, setCommand, skillNameOf, slotName, stageView, submitIntent, submitLabel, swapPreview, SKILL_BLOCKED_REASON, type Draft, type EndNote, type StageView,
} from './battle-model';
import { button, h } from './dom';
import { petSprite } from './pet-sprite';

export interface BattleScreenDeps {
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  /** Người chơi bấm Tiếp tục sau khi trận kết thúc. `taming`: có bước thuần hóa đang chờ. */
  onDone: (result: 'thang' | 'thua', taming: boolean) => void;
  /** T-114. Sân 3D: nhận bản chụp hiển thị mỗi lần vẽ lại màn (chỉ đọc). */
  onView?: (view: StageView) => void;
  /** T-114/T-112. Sự kiện một vòng vừa giải quyết. */
  onRound?: (events: readonly BattleEvent[]) => void;
  /** T-132. Sân 3D còn đang diễn vòng trước. */
  stageBusy?: () => boolean;
  /** T-132. Tua nhanh phần còn lại của sân tới khung cuối. */
  onFastForward?: () => void;
}

const ACTIONS = [
  { key: 'danh-thuong', label: 'Đánh thường' },
  { key: 'ky-nang', label: 'Kỹ năng' },
  { key: 'phong-thu', label: 'Phòng thủ' },
  { key: 'doi-cho', label: 'Đổi chỗ' },
] as const;

interface CardRefs {
  root: HTMLElement; mark: HTMLElement; name: HTMLElement; hpText: HTMLElement; hpFill: HTMLElement;
  focus: HTMLElement; cmd: HTMLElement; sprite: HTMLElement; species: string | null;
}

/** Màn trận ba ô (T-041). Chỉ đọc `BattleState`; mọi thay đổi đi qua `dispatch(SubmitRound)`. */
export class BattleScreen {
  readonly el = h('div', 'dc-screen dc-battle');
  private battle: BattleState;
  private draft: Draft = {};
  private active: PetUid | null;
  private mode: 'lenh' | 'o-doi' = 'lenh';
  private locked = false;
  private message = '';
  private ended: { result: 'thang' | 'thua'; taming: boolean; note: EndNote } | null = null;
  private finished = false;
  private readonly logLines: string[] = [];

  private readonly foeSprite = h('span', 'dcb-sprite dcb-foe-sprite');
  private foeSpecies: string | null = null;
  private readonly foeName = h('b', 'dcb-foe-name');
  private readonly foeHp = h('span', 'dcb-foe-hp');
  private readonly foeFill = h('div', 'dcb-fill');
  private readonly round = h('span', 'dcb-round');
  private readonly intent = h('div', 'dcb-intent');
  private readonly log = h('div', 'dcb-log');
  private readonly logToggle: HTMLButtonElement;
  private logOpen = false;
  private readonly effects = h('div', 'dcb-effects');
  private readonly preview = h('div', 'dcb-preview');
  private readonly cards: CardRefs[] = [];
  private readonly actionBar = h('div', 'dcb-actions');
  private readonly note = h('div', 'dcb-note');
  private readonly submit: HTMLButtonElement;
  private readonly result = h('div', 'dcb-result');
  private readonly resultText = h('p', 'dcb-result-text');
  private readonly resultBtn: HTMLButtonElement;
  private readonly onKey = (e: KeyboardEvent): void => this.handleKey(e);
  private lastBusy = false;
  private readonly busyTimer: number;

  constructor(battle: BattleState, private readonly deps: BattleScreenDeps) {
    this.battle = battle;
    this.active = nextUnassigned(battle, {}, null);
    this.logLines.push(`Bạn gặp ${enemyName(battle)}. Hãy chọn lệnh cho từng pet.`);

    const foe = h('div', 'dcb-foe');
    const foeHead = h('div', 'dcb-foe-head');
    foeHead.append(this.foeSprite, this.foeName, this.foeHp, this.round);
    const bar = h('div', 'dcb-bar');
    bar.append(this.foeFill);
    foe.append(foeHead, bar);

    const slots = h('div', 'dcb-slots');
    for (let i = 0; i < 3; i++) {
      const root = h('div', 'dcb-card');
      const mark = h('div', 'dcb-card-mark');
      const head = h('div', 'dcb-card-head');
      const sprite = h('span', 'dcb-sprite dcb-card-sprite');
      const slotLabel = h('span', 'dcb-card-slot', `Ô ${slotName(i)}`);
      const name = h('b', 'dcb-card-name');
      head.append(sprite, slotLabel, name);
      const hpText = h('div', 'dcb-card-hp');
      const bar = h('div', 'dcb-bar');
      const hpFill = h('div', 'dcb-fill');
      bar.append(hpFill);
      const focus = h('div', 'dcb-card-focus');
      const cmd = h('div', 'dcb-card-cmd');
      root.append(mark, head, hpText, bar, focus, cmd);
      root.addEventListener('click', () => {
        const uid = this.battle.slots[i];
        if (uid && !this.locked && !this.ended && (this.battle.fighters[uid]?.hp ?? 0) > 0) {
          this.active = uid;
          this.mode = 'lenh';
          this.render();
        }
      });
      this.cards.push({ root, mark, name, hpText, hpFill, focus, cmd, sprite, species: null });
      slots.append(root);
    }

    this.submit = button('Chốt vòng (Enter)', 'dc-btn primary dcb-submit', () => this.pressSubmit());
    const bottom = h('div', 'dcb-bottom');
    const submitRow = h('div', 'dcb-submit-row');
    submitRow.append(this.note, this.submit);
    bottom.append(submitRow);

    this.resultBtn = button('Tiếp tục (Enter)', 'dc-btn primary', () => this.finish());
    this.result.append(this.resultText, this.resultBtn);
    this.result.hidden = true;

    this.logToggle = button('Nhật ký (L)', 'dcb-log-toggle', () => this.toggleLog());
    const top = h('div', 'dcb-top');
    top.append(foe, this.intent, this.effects);
    const logBox = h('div', 'dcb-logbox');
    logBox.append(this.log, this.logToggle);
    const dock = h('div', 'dcb-dock');
    dock.append(this.preview, this.actionBar, slots, bottom, this.result);
    this.el.append(top, logBox, dock);
    window.addEventListener('keydown', this.onKey);
    this.render();
    this.busyTimer = window.setInterval(() => this.syncBusy(), 60);
  }

  private get stageBusy(): boolean {
    return this.deps.stageBusy?.() ?? false;
  }

  /** T-132. Nhãn nút theo trạng thái sân; chỉ vẽ lại khi trạng thái đổi. */
  private syncBusy(): void {
    const busy = this.stageBusy;
    if (busy === this.lastBusy) return;
    this.render();
  }

  /** Nhận kết quả mỗi lệnh đã áp (từ thông báo của session). */
  update(state: GameState, events: readonly GameEvent[]): void {
    let advanced = false;
    for (const e of events) {
      if (e.kind === 'round-resolved') {
        this.logLines.push(`Vòng ${e.round}`, ...describeEvents(this.battle, e.events as BattleEvent[]));
        this.deps.onRound?.(e.events as BattleEvent[]);
        this.battle = foldEvents(this.battle, e.events);
        advanced = true;
      } else if (e.kind === 'battle-ended') {
        this.ended = { result: e.result, taming: events.some((x) => x.kind === 'taming-pending'), note: endNote(events) };
      }
    }
    if (!advanced) return;
    if (state.session.battle) this.battle = state.session.battle;
    this.draft = {};
    this.mode = 'lenh';
    this.message = '';
    this.locked = false;
    this.active = nextUnassigned(this.battle, this.draft, null);
    this.render();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey);
    window.clearInterval(this.busyTimer);
    this.el.remove();
  }

  private toggleLog(): void {
    this.logOpen = !this.logOpen;
    this.render();
  }

  private finish(): void {
    if (this.finished || !this.ended) return;
    this.finished = true;
    const { result, taming } = this.ended;
    this.dispose();
    this.deps.onDone(result, taming);
  }

  private choose(cmd: PetCommand): void {
    if (!this.active || this.locked || this.ended) return;
    const r = setCommand(this.battle, this.draft, this.active, cmd);
    if (!r.ok) {
      this.message = r.reason;
      this.mode = 'lenh';
      this.render();
      return;
    }
    this.draft = r.draft;
    this.message = '';
    this.mode = 'lenh';
    this.active = nextUnassigned(this.battle, this.draft, this.active) ?? this.active;
    this.render();
  }

  private pickAction(kind: (typeof ACTIONS)[number]['key']): void {
    if (this.locked || this.ended || !this.active) return;
    if (kind === 'doi-cho') {
      this.mode = 'o-doi';
      this.message = 'Chọn ô để đổi chỗ (phím 1–3, Esc để hủy).';
      this.render();
    } else {
      this.choose({ kind });
    }
  }

  /** T-132. Bấm Chốt/Enter: sân đang diễn thì tua trước (và chốt luôn nếu đã đủ lệnh); sân rảnh thì chốt. */
  private pressSubmit(): void {
    if (this.locked || this.ended) return;
    const intent = submitIntent(this.stageBusy, aliveUids(this.battle).every((u) => this.draft[u]));
    if (intent.fastForward) this.deps.onFastForward?.();
    if (intent.submit) this.submitRound();
    else this.render();
  }

  private submitRound(): void {
    if (this.locked || this.ended) return;
    const plan = buildPlan(this.battle, this.draft);
    if (!plan.ok) {
      this.message = plan.reason;
      this.render();
      return;
    }
    this.locked = true;
    this.message = '';
    this.render();
    void this.deps.dispatch({ kind: 'SubmitRound', plan: plan.plan }).then((o) => {
      if (o.status === 'applied') return; // update() đã chạy khi session phát thông báo
      this.locked = false;
      this.message = o.reason;
      this.render();
    });
  }

  private handleKey(e: KeyboardEvent): void {
    if (this.finished) return;
    if (this.ended) {
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (!e.repeat) this.finish();
      }
      return;
    }
    if (e.code === 'KeyL') {
      e.preventDefault();
      if (!e.repeat) this.toggleLog();
      return;
    }
    const digit = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
    if (digit) {
      e.preventDefault();
      const n = Number(digit[1]) - 1;
      if (this.mode === 'o-doi') {
        if (n <= 2) this.choose({ kind: 'doi-cho', withSlot: n as 0 | 1 | 2 });
      } else {
        this.pickAction(ACTIONS[n]!.key);
      }
    } else if (e.code === 'Escape') {
      e.preventDefault();
      if (this.mode === 'o-doi') { this.mode = 'lenh'; this.message = ''; this.render(); }
    } else if (e.code === 'Tab' || e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
      e.preventDefault();
      if (this.locked) return;
      const dir = e.code === 'ArrowLeft' || (e.code === 'Tab' && e.shiftKey) ? -1 : 1;
      this.active = cycleUid(this.battle, this.active, dir) ?? this.active;
      this.mode = 'lenh';
      this.message = '';
      this.render();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      e.preventDefault();
      if (!e.repeat) this.pressSubmit();
    }
  }

  /** Ảnh pet pixel 4x (48 px). Chỉ dựng lại khi đổi loài, để không nháy mỗi lần vẽ. */
  private setSprite(host: HTMLElement, current: string | null, next: string | null, store: (v: string | null) => void): void {
    if (current === next) return;
    store(next);
    const img = next ? petSprite(next, 4) : null;
    host.replaceChildren(...(img ? [img] : []));
    host.hidden = !img;
  }

  private render(): void {
    const b = this.battle;
    this.foeName.textContent = enemyName(b);
    const foe = leadEnemy(b);
    this.setSprite(this.foeSprite, this.foeSpecies, foe.speciesId, (v) => (this.foeSpecies = v));
    this.foeHp.textContent = `HP ${foe.hp}/${foe.maxHp}`;
    this.foeFill.style.width = `${pct(foe.hp, foe.maxHp)}%`;
    this.round.textContent = `Vòng ${b.round}`;

    const banner = intentBanner(b);
    this.intent.textContent = this.ended ? 'Trận đã kết thúc.' : `Ý định địch: ${banner.text}`;
    this.intent.classList.toggle('is-over', this.ended !== null);

    this.log.replaceChildren(...this.logLines.slice(this.logOpen ? -40 : -4).map((t) => h('div', t.startsWith('Vòng ') ? 'dcb-log-round' : 'dcb-log-line', t)));
    this.log.classList.toggle('is-open', this.logOpen);
    this.log.scrollTop = this.log.scrollHeight;
    this.logToggle.textContent = this.logOpen ? 'Thu gọn (L)' : 'Nhật ký (L)';

    const fx = this.ended ? [] : effectLabels(b);
    this.effects.replaceChildren(...fx.map((t) => h('span', 'dcb-effect', t)));
    this.effects.hidden = fx.length === 0;
    const swap = this.ended ? null : swapPreview(b, this.draft);
    this.preview.textContent = swap?.text ?? '';
    this.preview.hidden = !swap;

    this.cards.forEach((c, i) => {
      const uid = b.slots[i] ?? null;
      const f = uid ? b.fighters[uid] : undefined;
      const targeted = !this.ended && banner.targetSlot === i;
      c.root.classList.toggle('is-target', targeted);
      c.root.classList.toggle('is-active', !this.ended && uid !== null && uid === this.active);
      c.root.classList.toggle('is-down', !f || f.hp <= 0);
      this.setSprite(c.sprite, c.species, f?.speciesId ?? null, (v) => (c.species = v));
      c.root.classList.toggle('is-swap', !!uid && !!swap && (uid === swap.initiatorUid || uid === swap.partnerUid));
      c.mark.textContent = targeted ? 'Bị nhắm' : '';
      c.mark.hidden = !targeted;
      if (!uid || !f) {
        c.name.textContent = 'Ô trống';
        c.hpText.textContent = '';
        c.hpFill.style.width = '0%';
        c.focus.textContent = '';
        c.cmd.textContent = '';
        return;
      }
      c.name.textContent = petName(b, uid);
      c.hpText.textContent = `HP ${f.hp}/${f.maxHp}`;
      c.hpFill.style.width = `${pct(f.hp, f.maxHp)}%`;
      c.hpFill.classList.toggle('is-low', f.hp > 0 && f.hp * 4 <= f.maxHp);
      c.focus.textContent = `${'●'.repeat(f.focus)}${'○'.repeat(2 - f.focus)} Tập trung ${f.focus}/2`;
      c.cmd.textContent = f.hp <= 0 ? 'Đã gục'
        : swap && uid === swap.initiatorUid ? swap.initiatorNote : `Lệnh: ${commandLabel(this.draft[uid])}`;
    });

    this.deps.onView?.(stageView(b, this.active, this.ended !== null));
    this.renderActions();
    const alive = aliveUids(b);
    const ready = alive.every((u) => this.draft[u]);
    this.submit.disabled = this.locked || this.ended !== null || !ready;
    this.lastBusy = this.stageBusy;
    this.submit.textContent = submitLabel(this.locked, this.lastBusy, ready);
    this.submit.classList.toggle('is-playing', this.lastBusy && !this.locked);
    const who = this.active ? `Đang chọn lệnh cho ${petName(b, this.active)} (Tab hoặc ←/→ đổi pet).` : '';
    this.note.textContent = this.message || (this.ended ? '' : who);
    this.note.classList.toggle('is-warn', this.message !== '');
    this.actionBar.hidden = this.ended !== null;
    this.submit.hidden = this.ended !== null;
    this.result.hidden = this.ended === null;
    if (this.ended) {
      const { note } = this.ended;
      this.resultText.textContent =
        this.ended.result === 'thua'
          ? note.lose.text
          : this.ended.taming ? `${enemyName(b)} không còn sức chống cự. Hãy xem nó cần gì.` : [`Bạn đã thắng ${enemyName(b)}.`, note.winExtra].filter(Boolean).join(' ');
      this.resultBtn.textContent = this.ended.result === 'thua' ? note.lose.button : this.ended.taming ? 'Tới thuần hóa (Enter)' : 'Tiếp tục (Enter)';
      queueMicrotask(() => this.resultBtn.focus());
    }
  }

  private renderActions(): void {
    const b = this.battle;
    const f = this.active ? b.fighters[this.active] : undefined;
    const own = this.active ? b.slots.indexOf(this.active) : -1;
    const btns: HTMLButtonElement[] = [];
    if (this.mode === 'o-doi') {
      for (let i = 0; i < 3; i++) {
        const other = b.slots[i];
        const ok = i !== own && !!other && (b.fighters[other]?.hp ?? 0) > 0;
        const btn = button(`${i + 1} · Ô ${slotName(i)}${other && ok ? ` (${petName(b, other)})` : ''}`, 'dc-btn dcb-act', () => this.choose({ kind: 'doi-cho', withSlot: i as 0 | 1 | 2 }));
        btn.disabled = !ok || this.locked;
        btns.push(btn);
      }
      btns.push(button('Hủy (Esc)', 'dc-btn dcb-act', () => { this.mode = 'lenh'; this.message = ''; this.render(); }));
    } else {
      ACTIONS.forEach((a, i) => {
        const skillBlocked = a.key === 'ky-nang' && !!f && !canUseSkill(f);
        const label = a.key === 'ky-nang' && f ? `${i + 1} · ${a.label}: ${skillNameOf(f)}` : `${i + 1} · ${a.label}`;
        const btn = button(label, 'dc-btn dcb-act', () => this.pickAction(a.key));
        const chosen = this.active ? this.draft[this.active]?.kind === a.key : false;
        btn.classList.toggle('is-chosen', chosen);
        btn.disabled = this.locked;
        if (skillBlocked) {
          btn.classList.add('is-dim');
          btn.title = SKILL_BLOCKED_REASON;
          btn.setAttribute('aria-disabled', 'true');
          btn.append(h('small', 'dcb-act-why', 'Cần Tập trung ≥ 1'));
        }
        btns.push(btn);
      });
    }
    this.actionBar.replaceChildren(...btns);
  }
}

function pct(v: number, max: number): number {
  return max <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((v / max) * 100)));
}
