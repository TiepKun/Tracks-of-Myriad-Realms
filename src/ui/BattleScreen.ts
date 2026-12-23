import type { BattleEvent, BattleState, PetCommand } from '../core/combat/types';
import type { PetUid } from '../core/ids';
import type { Slot } from '../core/combat/types';
import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import type { DispatchOutcome } from '../game/session';
import {
  aliveUids, armorView, buildPlan, canUseSkill, commandLabel, counterPreview, cycleTarget, cycleUid, defaultTarget, effectLabels, ELEMENT_LABEL, elementOf,
  elementsShown, endNote, enemyIntentView, foeLabel, foeLabelAt, foesTitle, foldEvents, intentBanner, needsTargetPick, pacedStageView, spikeBadge, threatSlots,
  nextUnassigned, petName, setCommand, skillNameOf, slotName, submitIntent, submitLabel, swapPreview, SKILL_BLOCKED_REASON, type Draft, type EndNote, type StageView,
} from './battle-model';
import { CalloutQueue, markShown, paceCallouts, pacedBattle, paceLines, startPace, unshown, type PacedRound } from './battle-pace';
import { button, h } from './dom';
import { petSprite } from './pet-sprite';

export interface BattleScreenDeps {
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  /** Người chơi bấm Tiếp tục sau khi trận kết thúc. `taming`: có bước thuần hóa đang chờ. */
  onDone: (result: 'thang' | 'thua', taming: boolean) => void;
  /** T-114. Sân 3D: nhận bản chụp hiển thị mỗi lần vẽ lại màn (chỉ đọc). */
  onView?: (view: StageView) => void;
  /**
   * T-114/T-112. Sự kiện một vòng vừa giải quyết. T-155: sân gọi `onBeat(chỉ số)` mỗi khi diễn xong các sự kiện đó (đòn chạm,
   * gai mọc, gục...) để HUD đổi theo nhịp sân. Trả `true` nếu sân sẽ báo mốc; `false` (không có sân, ảnh tĩnh) thì HUD hiện ngay cả vòng.
   */
  onRound?: (events: readonly BattleEvent[], onBeat: (indices: readonly number[]) => void) => boolean;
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
  armor: HTMLElement; intent: HTMLElement; effects: HTMLElement; callouts: HTMLElement; species: string | null;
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
  /** T-155. Vòng sân đang diễn: HUD hiện trạng thái trước vòng gấp các sự kiện sân đã diễn; null khi sân đã diễn xong. */
  private pace: PacedRound | null = null;
  /** Số thứ tự vòng đang diễn: mốc của vòng đã kết thúc (tua, vòng mới) bị bỏ qua. */
  private paceId = 0;
  private renderQueued = false;
  /** T-155. Chữ nổi trên thẻ địch: mỗi lần hiện một phần tử mới, sống đủ `CALLOUT_MS`. */
  private readonly calloutQ = new CalloutQueue();
  private readonly calloutEls = new Map<number, HTMLElement>();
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
      const callouts = h('div', 'dcb-foe-callouts');
      root.append(head, bar, armor, intent, effects, callouts);
      const slot = i as Slot;
      root.addEventListener('click', () => this.confirmTarget(slot));
      root.addEventListener('mouseenter', () => {
        if (this.mode === 'muc-tieu' && this.pick && this.pick.slot !== slot && (this.battle.enemies[slot]?.hp ?? 0) > 0) {
          this.pick = { ...this.pick, slot };
          this.render();
        }
      });
      this.foes.push({ root, sprite, name, elem, hp, fill, armor, intent, effects, callouts, species: null });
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

  /** T-132. Nhãn nút theo trạng thái sân; chỉ vẽ lại khi trạng thái đổi. T-155: sân hết bận thì HUD về trạng thái thật. */
  private syncBusy(): void {
    const busy = this.stageBusy;
    if (busy === this.lastBusy && !(this.pace && !busy)) return;
    this.render();
  }

  /** Nhận kết quả mỗi lệnh đã áp (từ thông báo của session). */
  update(state: GameState, events: readonly GameEvent[]): void {
    let advanced = false;
    for (const e of events) {
      if (e.kind === 'round-resolved') {
        const evs = e.events as BattleEvent[];
        this.endPace(); // vòng trước chưa diễn xong (Chốt đã tua trước nên hiếm): hiện nốt rồi mới sang vòng mới
        const before = this.battle;
        this.logLines.push(`Vòng ${e.round}`);
        this.battle = foldEvents(this.battle, evs);
        // T-155. HUD giữ trạng thái trước vòng, đổi theo từng mốc sân báo; sân diễn xong thì về trạng thái thật.
        this.pace = startPace(before, evs);
        const id = ++this.paceId;
        const paced = this.deps.onRound?.(evs, (idx) => this.onBeat(id, idx)) ?? false;
        if (!paced) this.endPace();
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
    this.calloutQ.clear();
    this.pace = null;
    this.el.remove();
  }

  /** T-155. Sân vừa diễn các sự kiện `idx` của vòng `id`: nối nhật ký, hiện chữ nổi, vẽ lại HUD (gom trong một vi tác vụ). */
  private onBeat(id: number, idx: readonly number[]): void {
    if (id !== this.paceId || !this.pace || this.finished) return;
    const r = markShown(this.pace, idx);
    if (r.fresh.length === 0) return;
    this.pace = r.pace;
    this.reveal(r.pace, r.fresh);
    this.queueRender();
  }

  /** T-155. Hiện nốt vòng đang diễn (sân xong, tua, không có sân) và về trạng thái thật. */
  private endPace(): void {
    const p = this.pace;
    if (!p) return;
    this.pace = null;
    this.reveal(p, unshown(p));
  }

  private reveal(p: PacedRound, fresh: readonly number[]): void {
    this.logLines.push(...paceLines(p, fresh));
    const now = performance.now();
    for (const c of paceCallouts(p, fresh)) this.calloutQ.push(c.enemySlot, c.text, now);
  }

  private queueRender(): void {
    if (this.renderQueued) return;
    this.renderQueued = true;
    queueMicrotask(() => {
      this.renderQueued = false;
      if (!this.finished) this.render();
    });
  }

  /**
   * T-155. Chữ nổi (Khắc hệ!, Vỡ giáp!, Giai đoạn 2!): mỗi mục trong hàng là một phần tử riêng tạo khi hiện, nên hoạt ảnh luôn
   * chạy lại từ đầu; phần tử giữ nguyên qua các lần vẽ lại và chỉ gỡ khi mục hết hạn.
   */
  private syncCallouts(): void {
    const now = performance.now();
    const live = this.calloutQ.live(now);
    const keep = new Set(live.map((c) => c.id));
    for (const [id, el] of this.calloutEls) {
      if (keep.has(id)) continue;
      el.remove();
      this.calloutEls.delete(id);
    }
    for (const c of live) {
      if (this.calloutEls.has(c.id)) continue;
      const el = h('div', 'dcb-foe-callout', c.text);
      this.calloutEls.set(c.id, el);
      this.foes[c.slot]?.callouts.append(el);
    }
    window.clearTimeout(this.calloutTimer);
    const next = this.calloutQ.nextExpiry();
    if (next !== null && !this.finished) this.calloutTimer = window.setTimeout(() => this.syncCallouts(), Math.max(16, next - now + 16));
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
    if (this.finished || !this.ended || this.pace) return;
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
    if (intent.fastForward) {
      this.deps.onFastForward?.();
      this.endPace(); // T-155: tua thì HUD nhảy tới cuối ngay
    }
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
        if (e.repeat) return;
        if (this.pace) this.skipPlayback(); // T-155: sân còn diễn vòng cuối thì Enter tua cho hiện kết quả; Enter sau mới đóng
        else this.finish();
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

  /** T-155. Tua phần sân còn lại của vòng cuối và hiện kết quả. */
  private skipPlayback(): void {
    this.deps.onFastForward?.();
    this.endPace();
    this.render();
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
    // T-155. Sân diễn xong (hoặc không có sân) thì về trạng thái thật.
    if (this.pace && !this.stageBusy) this.endPace();
    const real = this.battle;
    // HUD hiển thị theo nhịp sân; lệnh, ô chọn, nút chốt luôn theo trạng thái thật.
    const b = this.pace ? pacedBattle(this.pace) : real;
    /** Trận đã kết thúc theo luật: hết chọn lệnh. */
    const closed = this.ended !== null;
    /** Sân đã diễn xong vòng cuối: hiện kết quả, hết ý định và dấu nhắm. */
    const over = closed && this.pace === null;
    this.round.textContent = `Vòng ${real.round}`;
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
      const realDown = (real.enemies[s]?.hp ?? 0) <= 0;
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
      const iv = inline && !over ? enemyIntentView(b, s) : null;
      r.intent.hidden = !iv;
      r.intent.textContent = iv ? iv.text : '';
      r.intent.classList.toggle('is-area', !!iv?.isArea);
      const fxs = inline && !over && !down ? effectLabels(b, s) : [];
      r.effects.replaceChildren(...fxs.map((t) => h('span', 'dcb-effect', t)));
      r.effects.hidden = fxs.length === 0;
      r.root.classList.toggle('is-down', down);
      // Chọn ô địch theo trạng thái thật: địch đã gục theo luật không chọn được dù sân chưa diễn tới cú gục.
      r.root.classList.toggle('is-pick', picking && this.pick!.slot === s && !realDown);
      r.root.classList.toggle('is-pickable', picking && !realDown);
      const counter = picking && this.active && !realDown && this.pick ? counterPreview(real, this.active, s) : false;
      r.root.classList.toggle('is-counter', counter);
      if (counter) r.elem.textContent = `${r.elem.textContent} · Khắc hệ`;
    }

    this.syncCallouts();

    const banner = intentBanner(b);
    this.intent.textContent = over ? 'Trận đã kết thúc.' : `Ý định địch: ${banner.text}`;
    this.intent.classList.toggle('is-over', over);
    this.intent.hidden = inline && !over;
    const threat = over ? [] : threatSlots(b);

    this.log.replaceChildren(...this.logLines.slice(this.logOpen ? -40 : -4).map((t) => h('div', t.startsWith('Vòng ') ? 'dcb-log-round' : 'dcb-log-line', t)));
    this.log.classList.toggle('is-open', this.logOpen);
    this.log.scrollTop = this.log.scrollHeight;
    this.logToggle.textContent = this.logOpen ? 'Thu gọn (L)' : 'Nhật ký (L)';

    const fx = over || inline ? [] : effectLabels(b);
    this.effects.replaceChildren(...fx.map((t) => h('span', 'dcb-effect', t)));
    this.effects.hidden = fx.length === 0;
    const swap = closed ? null : swapPreview(real, this.draft);
    this.preview.textContent = swap?.text ?? '';
    this.preview.hidden = !swap;

    this.cards.forEach((c, i) => {
      const uid = b.slots[i] ?? null;
      const f = uid ? b.fighters[uid] : undefined;
      const targeted = threat.includes(i as Slot);
      c.root.classList.toggle('is-target', targeted);
      c.root.classList.toggle('is-active', !closed && uid !== null && uid === this.active);
      c.root.classList.toggle('is-down', !f || f.hp <= 0);
      this.setSprite(c.sprite, c.species, f?.speciesId ?? null, (v) => (c.species = v));
      c.root.classList.toggle('is-swap', !!uid && !!swap && (uid === swap.initiatorUid || uid === swap.partnerUid));
      c.mark.textContent = targeted ? 'Bị nhắm' : '';
      c.mark.hidden = !targeted;
      const sp = over ? null : spikeBadge(b, i as Slot);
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
        : swap && uid === swap.initiatorUid ? swap.initiatorNote : `Lệnh: ${commandLabel(this.draft[uid], real)}`;
    });

    this.el.classList.toggle('is-picking', picking);
    this.deps.onView?.(pacedStageView(real, b, this.active, closed, over, picking ? this.pick!.slot : null));
    this.renderActions();
    const alive = aliveUids(real);
    const ready = alive.every((u) => this.draft[u]);
    this.submit.disabled = this.locked || closed || !ready;
    this.lastBusy = this.stageBusy;
    this.submit.textContent = submitLabel(this.locked, this.lastBusy, ready);
    this.submit.classList.toggle('is-playing', this.lastBusy && !this.locked);
    const pickWho = picking && this.active ? `Chọn địch cho ${petName(real, this.active)}: ←/→ hoặc bấm thẻ địch, Enter xác nhận, Esc quay lại.` : '';
    const who = pickWho || (this.active ? `Đang chọn lệnh cho ${petName(real, this.active)} (Tab hoặc ←/→ đổi pet).` : '');
    // T-155: trận đã kết thúc mà sân còn diễn vòng cuối: báo Enter để xem kết quả ngay.
    this.note.textContent = this.message || (over ? '' : closed ? 'Đang diễn vòng cuối… (Enter: xem kết quả)' : who);
    this.note.classList.toggle('is-warn', this.message !== '');
    this.actionBar.hidden = closed;
    this.submit.hidden = closed;
    // T-155. Kết quả trận hiện khi sân diễn xong vòng cuối, không trước cú đánh cuối.
    this.result.hidden = !over;
    if (this.ended && over) {
      const { note } = this.ended;
      this.resultText.textContent =
        this.ended.result === 'thua'
          ? note.lose.text
          : this.ended.taming ? `${foesTitle(real)} không còn sức chống cự. Hãy xem nó cần gì.` : [`Bạn đã thắng ${foesTitle(real)}.`, note.winExtra].filter(Boolean).join(' ');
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
