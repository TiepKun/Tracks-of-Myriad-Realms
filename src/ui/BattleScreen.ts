import type { BattleEvent, BattleState, PetCommand } from '../core/combat/types';
import type { PetUid } from '../core/ids';
import type { Slot } from '../core/combat/types';
import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import type { DispatchOutcome } from '../game/session';
import {
  aliveUids, armorView, buildPlan, canUseSkill, commandLabel, counterPreview, cycleTarget, cycleUid, defaultTarget, describeEvents, effectLabels, ELEMENT_LABEL, elementOf,
  elementsShown, endNote, enemyIntentView, foeLabel, foeLabelAt, foesTitle, foldEvents, intentBanner, needsTargetPick, roundCallouts, spikeBadge, threatSlots,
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

interface FoeRefs {
  root: HTMLElement; sprite: HTMLElement; name: HTMLElement; elem: HTMLElement; hp: HTMLElement; fill: HTMLElement;
  armor: HTMLElement; intent: HTMLElement; effects: HTMLElement; callout: HTMLElement; species: string | null;
}

interface CardRefs {
  root: HTMLElement; mark: HTMLElement; elem: HTMLElement; spike: HTMLElement; name: HTMLElement; hpText: HTMLElement; hpFill: HTMLElement;
  focus: HTMLElement; cmd: HTMLElement; sprite: HTMLElement; species: string | null;
}

/** Màn trận ba ô (T-041). Chỉ đọc `BattleState`; mọi thay đổi đi qua `dispatch(SubmitRound)`. */
export class BattleScreen {
  readonly el = h('div', 'dc-screen dc-battle');
  private battle: BattleState;
  private draft: Draft = {};
  private active: PetUid | null;
  private mode: 'lenh' | 'o-doi' | 'muc-tieu' = 'lenh';
  /** T-138. Bước chọn ô địch sau Đánh/Kỹ năng. */
  private pick: { kind: 'danh-thuong' | 'ky-nang'; slot: Slot } | null = null;
  private readonly callouts = new Map<Slot, string>();
  private calloutTimer = 0;
  private locked = false;
  private message = '';
  private ended: { result: 'thang' | 'thua'; taming: boolean; note: EndNote } | null = null;
  private finished = false;
  private readonly logLines: string[] = [];

  private readonly foes: FoeRefs[] = [];
  private readonly foesBox = h('div', 'dcb-foes');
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
    this.logLines.push(`Bạn gặp ${foesTitle(battle)}. Hãy chọn lệnh cho từng pet.`);

    for (let i = 0; i < 3; i++) {
      const root = h('div', 'dcb-foe');
      root.dataset.slot = String(i);
      const head = h('div', 'dcb-foe-head');
      const sprite = h('span', 'dcb-sprite dcb-foe-sprite');
      const name = h('b', 'dcb-foe-name');
      const elem = h('span', 'dcb-elem');
      const hp = h('span', 'dcb-foe-hp');
      head.append(sprite, name, elem, hp);
      const bar = h('div', 'dcb-bar');
      const fill = h('div', 'dcb-fill');
      bar.append(fill);
      const armor = h('div', 'dcb-foe-armor');
      const intent = h('div', 'dcb-foe-intent');
      const effects = h('div', 'dcb-foe-effects');
      const callout = h('div', 'dcb-foe-callout');
      root.append(head, bar, armor, intent, effects, callout);
      const slot = i as Slot;
      root.addEventListener('click', () => this.confirmTarget(slot));
      root.addEventListener('mouseenter', () => {
        if (this.mode === 'muc-tieu' && this.pick && this.pick.slot !== slot && (this.battle.enemies[slot]?.hp ?? 0) > 0) {
          this.pick = { ...this.pick, slot };
          this.render();
        }
      });
      this.foes.push({ root, sprite, name, elem, hp, fill, armor, intent, effects, callout, species: null });
    }

    const slots = h('div', 'dcb-slots');
    for (let i = 0; i < 3; i++) {
      const root = h('div', 'dcb-card');
      const mark = h('div', 'dcb-card-mark');
      const elem = h('span', 'dcb-elem');
      const spike = h('div', 'dcb-card-spike');
      const head = h('div', 'dcb-card-head');
      const sprite = h('span', 'dcb-sprite dcb-card-sprite');
      const slotLabel = h('span', 'dcb-card-slot', `Ô ${slotName(i)}`);
      const name = h('b', 'dcb-card-name');
      head.append(sprite, slotLabel, name, elem);
      const hpText = h('div', 'dcb-card-hp');
      const bar = h('div', 'dcb-bar');
      const hpFill = h('div', 'dcb-fill');
      bar.append(hpFill);
      const focus = h('div', 'dcb-card-focus');
      const cmd = h('div', 'dcb-card-cmd');
      root.append(mark, spike, head, hpText, bar, focus, cmd);
      root.addEventListener('click', () => {
        const uid = this.battle.slots[i];
        if (uid && !this.locked && !this.ended && (this.battle.fighters[uid]?.hp ?? 0) > 0) {
          this.active = uid;
          this.mode = 'lenh';
          this.pick = null;
          this.render();
        }
      });
      this.cards.push({ root, mark, elem, spike, name, hpText, hpFill, focus, cmd, sprite, species: null });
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
    top.append(this.round, this.foesBox, this.intent, this.effects);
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
        this.showCallouts(roundCallouts(e.events as BattleEvent[]));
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
    this.pick = null;
    this.message = '';
    this.locked = false;
    this.active = nextUnassigned(this.battle, this.draft, null);
    this.render();
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKey);
    window.clearInterval(this.busyTimer);
    window.clearTimeout(this.calloutTimer);
    this.el.remove();
  }

  /** T-138. Chữ nổi trên thẻ địch (Khắc hệ!, Vỡ giáp!, Giai đoạn 2!) hiện khoảng 1,6 giây. */
  private showCallouts(list: Array<{ enemySlot: Slot; text: string }>): void {
    if (list.length === 0) return;
    this.callouts.clear();
    for (const c of list) this.callouts.set(c.enemySlot, this.callouts.has(c.enemySlot) ? `${this.callouts.get(c.enemySlot)} ${c.text}` : c.text);
    window.clearTimeout(this.calloutTimer);
    this.calloutTimer = window.setTimeout(() => {
      this.callouts.clear();
      if (!this.finished) this.render();
    }, 1600);
  }

  private confirmTarget(slot: Slot): void {
    if (this.mode !== 'muc-tieu' || !this.pick || this.locked || this.ended) return;
    if ((this.battle.enemies[slot]?.hp ?? 0) <= 0) return;
    this.choose({ kind: this.pick.kind, targetEnemySlot: slot });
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
      this.pick = null;
      this.render();
      return;
    }
    this.draft = r.draft;
    this.message = '';
    this.mode = 'lenh';
    this.pick = null;
    this.active = nextUnassigned(this.battle, this.draft, this.active) ?? this.active;
    this.render();
  }

  private foesShown = '';

  private pickAction(kind: (typeof ACTIONS)[number]['key']): void {
    if (this.locked || this.ended || !this.active) return;
    if (kind === 'doi-cho') {
      this.mode = 'o-doi';
      this.message = 'Chọn ô để đổi chỗ (phím 1–3, Esc để hủy).';
      this.render();
    } else if (kind === 'danh-thuong' || kind === 'ky-nang') {
      const f = this.battle.fighters[this.active];
      if (kind === 'ky-nang' && f && !canUseSkill(f)) {
        this.message = SKILL_BLOCKED_REASON;
        this.mode = 'lenh';
        this.pick = null;
        this.render();
      } else if (needsTargetPick(this.battle, this.active, kind)) {
        this.mode = 'muc-tieu';
        this.pick = { kind, slot: defaultTarget(this.battle, this.draft, this.active) };
        this.message = '';
        this.render();
      } else {
        this.choose({ kind });
      }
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
    this.mode = 'lenh';
    this.pick = null;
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
    if (this.mode === 'muc-tieu' && this.pick) {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
        this.pick = { ...this.pick, slot: cycleTarget(this.battle, this.pick.slot, e.code === 'ArrowLeft' ? -1 : 1) };
        this.render();
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        if (!e.repeat) this.confirmTarget(this.pick.slot);
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        this.mode = 'lenh';
        this.pick = null;
        this.render();
        return;
      }
      if (e.code === 'Tab') this.pick = null; // rơi xuống nhánh đổi pet bên dưới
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
    this.round.textContent = `Vòng ${b.round}`;
    const present = ([0, 1, 2] as const).filter((s) => b.enemies[s] !== null);
    const multi = present.length >= 2;
    // Boss: ý định và hiệu ứng nằm ngay trong thẻ địch (gọn), để băng ý định không che thân boss.
    const inline = multi || present.some((s) => b.enemies[s]?.variant === 'boss');
    const picking = this.mode === 'muc-tieu' && this.pick !== null;
    const elems = elementsShown(b);
    this.foesBox.classList.toggle('is-multi', multi);
    this.foesBox.classList.toggle('is-boss', !multi && inline);
    // Chỉ gắn lại khi tập ô địch đổi: gỡ rồi gắn lại làm hoạt ảnh CSS chữ nổi chạy lại từ đầu.
    const presentKey = present.join(',');
    if (presentKey !== this.foesShown) {
      this.foesShown = presentKey;
      this.foesBox.replaceChildren(...present.map((s) => this.foes[s]!.root));
    }
    for (const s of present) {
      const e = b.enemies[s]!;
      const r = this.foes[s]!;
      const down = e.hp <= 0;
      this.setSprite(r.sprite, r.species, e.speciesId, (v) => (r.species = v));
      r.name.textContent = foeLabel(b, s);
      const el = elems ? elementOf(e.speciesId) : undefined;
      r.elem.textContent = el ? ELEMENT_LABEL[el] : '';
      r.elem.className = el ? `dcb-elem is-${el}` : 'dcb-elem';
      r.elem.hidden = !el;
      r.hp.textContent = `HP ${e.hp}/${e.maxHp}`;
      r.fill.style.width = `${pct(e.hp, e.maxHp)}%`;
      const arm = down ? null : armorView(b, s);
      r.armor.hidden = !arm;
      r.armor.textContent = arm ? `${'◆'.repeat(arm.armor)}${'◇'.repeat(arm.max - arm.armor)} Giáp Gai ${arm.armor}/${arm.max}` : '';
      const iv = inline && !this.ended ? enemyIntentView(b, s) : null;
      r.intent.hidden = !iv;
      r.intent.textContent = iv ? iv.text : '';
      r.intent.classList.toggle('is-area', !!iv?.isArea);
      const fxs = inline && !this.ended && !down ? effectLabels(b, s) : [];
      r.effects.replaceChildren(...fxs.map((t) => h('span', 'dcb-effect', t)));
      r.effects.hidden = fxs.length === 0;
      const call = this.callouts.get(s);
      r.callout.textContent = call ?? '';
      r.callout.hidden = !call;
      r.root.classList.toggle('is-down', down);
      r.root.classList.toggle('is-pick', picking && this.pick!.slot === s && !down);
      r.root.classList.toggle('is-pickable', picking && !down);
      const counter = picking && this.active && !down && this.pick ? counterPreview(b, this.active, s) : false;
      r.root.classList.toggle('is-counter', counter);
      if (counter) r.elem.textContent = `${r.elem.textContent} · Khắc hệ`;
    }

    const banner = intentBanner(b);
    this.intent.textContent = this.ended ? 'Trận đã kết thúc.' : `Ý định địch: ${banner.text}`;
    this.intent.classList.toggle('is-over', this.ended !== null);
    this.intent.hidden = inline && !this.ended;
    const threat = this.ended ? [] : threatSlots(b);

    this.log.replaceChildren(...this.logLines.slice(this.logOpen ? -40 : -4).map((t) => h('div', t.startsWith('Vòng ') ? 'dcb-log-round' : 'dcb-log-line', t)));
    this.log.classList.toggle('is-open', this.logOpen);
    this.log.scrollTop = this.log.scrollHeight;
    this.logToggle.textContent = this.logOpen ? 'Thu gọn (L)' : 'Nhật ký (L)';

    const fx = this.ended || inline ? [] : effectLabels(b);
    this.effects.replaceChildren(...fx.map((t) => h('span', 'dcb-effect', t)));
    this.effects.hidden = fx.length === 0;
    const swap = this.ended ? null : swapPreview(b, this.draft);
    this.preview.textContent = swap?.text ?? '';
    this.preview.hidden = !swap;

    this.cards.forEach((c, i) => {
      const uid = b.slots[i] ?? null;
      const f = uid ? b.fighters[uid] : undefined;
      const targeted = !this.ended && threat.includes(i as Slot);
      c.root.classList.toggle('is-target', targeted);
      c.root.classList.toggle('is-active', !this.ended && uid !== null && uid === this.active);
      c.root.classList.toggle('is-down', !f || f.hp <= 0);
      this.setSprite(c.sprite, c.species, f?.speciesId ?? null, (v) => (c.species = v));
      c.root.classList.toggle('is-swap', !!uid && !!swap && (uid === swap.initiatorUid || uid === swap.partnerUid));
      c.mark.textContent = targeted ? 'Bị nhắm' : '';
      c.mark.hidden = !targeted;
      const sp = this.ended ? null : spikeBadge(b, i as Slot);
      c.spike.textContent = sp ?? '';
      c.spike.hidden = !sp;
      const pel = elems && f ? elementOf(f.speciesId) : undefined;
      c.elem.textContent = pel ? ELEMENT_LABEL[pel] : '';
      c.elem.className = pel ? `dcb-elem is-${pel}` : 'dcb-elem';
      c.elem.hidden = !pel;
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
        : swap && uid === swap.initiatorUid ? swap.initiatorNote : `Lệnh: ${commandLabel(this.draft[uid], b)}`;
    });

    this.el.classList.toggle('is-picking', picking);
    this.deps.onView?.(stageView(b, this.active, this.ended !== null, picking ? this.pick!.slot : null));
    this.renderActions();
    const alive = aliveUids(b);
    const ready = alive.every((u) => this.draft[u]);
    this.submit.disabled = this.locked || this.ended !== null || !ready;
    this.lastBusy = this.stageBusy;
    this.submit.textContent = submitLabel(this.locked, this.lastBusy, ready);
    this.submit.classList.toggle('is-playing', this.lastBusy && !this.locked);
    const pickWho = picking && this.active ? `Chọn địch cho ${petName(b, this.active)}: ←/→ hoặc bấm thẻ địch, Enter xác nhận, Esc quay lại.` : '';
    const who = pickWho || (this.active ? `Đang chọn lệnh cho ${petName(b, this.active)} (Tab hoặc ←/→ đổi pet).` : '');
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
          : this.ended.taming ? `${foesTitle(b)} không còn sức chống cự. Hãy xem nó cần gì.` : [`Bạn đã thắng ${foesTitle(b)}.`, note.winExtra].filter(Boolean).join(' ');
      this.resultBtn.textContent = this.ended.result === 'thua' ? note.lose.button : this.ended.taming ? 'Tới thuần hóa (Enter)' : 'Tiếp tục (Enter)';
      queueMicrotask(() => this.resultBtn.focus());
    }
  }

  private renderActions(): void {
    const b = this.battle;
    const f = this.active ? b.fighters[this.active] : undefined;
    const own = this.active ? b.slots.indexOf(this.active) : -1;
    const btns: HTMLButtonElement[] = [];
    if (this.mode === 'muc-tieu' && this.pick) {
      for (const s of livingSlots(b)) {
        const btn = button(`◀▶ ${foeLabelAt(b, s)}`, 'dc-btn dcb-act', () => this.confirmTarget(s));
        btn.classList.toggle('is-chosen', this.pick.slot === s);
        btn.addEventListener('mouseenter', () => { if (this.pick && this.pick.slot !== s) { this.pick = { ...this.pick, slot: s }; this.render(); } });
        btns.push(btn);
      }
      btns.push(button('Quay lại (Esc)', 'dc-btn dcb-act', () => { this.mode = 'lenh'; this.pick = null; this.message = ''; this.render(); }));
    } else if (this.mode === 'o-doi') {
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

function livingSlots(b: BattleState): Slot[] {
  return ([0, 1, 2] as const).filter((s) => (b.enemies[s]?.hp ?? 0) > 0);
}

function pct(v: number, max: number): number {
  return max <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((v / max) * 100)));
}
