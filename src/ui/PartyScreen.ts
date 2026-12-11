import type { GameCommand, GameEvent, GameState } from '../core/state/types';
import type { DispatchOutcome } from '../game/session';
import { button, h } from './dom';
import {
  SLOT_LABELS, buildRoster, feedView, placeInSlot, removeFromSlots, rowOf, sendFirst, slotRows, upgradeView, validateSlots,
} from './party-model';
import type { PetRow, Slots } from './party-model';

export interface PartyScreenDeps {
  /** 'doi' là menu Đội (P); 'cham' là bàn chăm pet, có thêm Cho ăn, Nâng cấp, Hồi phục đội. */
  mode: 'doi' | 'cham';
  dispatch: (cmd: GameCommand) => Promise<DispatchOutcome>;
  onClose: () => void;
}

/** Menu Đội và bàn chăm pet (T-060). Dựng từ `party-model`; mọi thay đổi đi qua lệnh. */
export class PartyScreen {
  readonly el = h('div', 'dc-screen dc-party');
  private state: GameState;
  private selected: string | null = null;
  private locked = false;
  private message = '';
  private closed = false;
  private readonly onKey = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && !e.repeat && !this.closed) {
      e.preventDefault();
      this.close();
    }
  };

  constructor(state: GameState, private readonly deps: PartyScreenDeps) {
    this.state = state;
    const p = state.persistent;
    this.selected = p.party.find((u) => u !== null) ?? p.pets[0]?.uid ?? null;
    window.addEventListener('keydown', this.onKey);
    this.render();
  }

  get mode(): 'doi' | 'cham' {
    return this.deps.mode;
  }

  update(state: GameState, events: readonly GameEvent[]): void {
    this.state = state;
    for (const e of events) {
      if (e.kind === 'pet-fed') this.message = 'Đã cho ăn. Thân thiết tăng lên.';
      else if (e.kind === 'pet-upgraded') this.message = `Nâng cấp xong: Lv. ${e.level}, HP ${e.hp} / ${e.maxHp}.`;
      else if (e.kind === 'party-healed') this.message = 'Cả đội đã hồi đầy HP.';
      else if (e.kind === 'party-set') this.message = 'Đã cập nhật đội hình.';
      else if (e.kind === 'follower-set') this.message = e.uid === null ? 'Pet đã thu về.' : 'Pet đang đi theo bạn.';
    }
    this.locked = false;
    this.render();
  }

  close(): void {
    if (this.closed) return;
    this.dispose();
    this.deps.onClose();
  }

  dispose(): void {
    this.closed = true;
    window.removeEventListener('keydown', this.onKey);
    this.el.remove();
  }

  private send(cmd: GameCommand): void {
    if (this.locked || this.closed) return;
    this.locked = true;
    this.message = '';
    this.render();
    void this.deps.dispatch(cmd).then((o) => {
      if (this.closed || o.status === 'applied') return; // update() đã chạy
      this.locked = false;
      this.message = o.reason;
      this.render();
    });
  }

  private setParty(slots: Slots): void {
    const bad = validateSlots(this.state, slots);
    if (bad) {
      this.message = bad;
      this.render();
      return;
    }
    this.send({ kind: 'SetParty', slots });
  }

  private act(label: string, cls: string, onClick: () => void, disabledReason?: string | null): HTMLElement {
    const wrap = h('div', 'dcp-act');
    const b = button(label, `dc-btn ${cls}`, onClick);
    b.disabled = this.locked || !!disabledReason;
    wrap.append(b);
    if (disabledReason) wrap.append(h('span', 'dcp-why', disabledReason));
    return wrap;
  }

  private slotCard(i: number, row: PetRow | null): HTMLElement {
    const card = h('button', `dcp-slot${row && row.uid === this.selected ? ' is-selected' : ''}${row ? '' : ' is-empty'}`);
    card.type = 'button';
    card.append(h('span', 'dcp-slot-label', `Ô ${SLOT_LABELS[i]}`));
    card.append(h('span', 'dcp-slot-name', row ? `${row.name} Lv. ${row.level}${row.isLoan ? ' · Mượn' : ''}` : 'Trống'));
    if (row) card.append(h('span', 'dcp-slot-hp', `HP ${row.hp} / ${row.maxHp}`));
    if (row) card.addEventListener('click', () => { this.selected = row.uid; this.render(); });
    else card.disabled = true;
    return card;
  }

  private rosterRow(r: PetRow): HTMLElement {
    const b = h('button', `dcp-row${r.uid === this.selected ? ' is-selected' : ''}`);
    b.type = 'button';
    b.append(h('span', 'dcp-row-name', `${r.name} Lv. ${r.level}`));
    if (r.isLoan) b.append(h('span', 'dcp-tag', 'Mượn'));
    b.append(h('span', 'dcp-row-sub', `HP ${r.hp} / ${r.maxHp} · ${r.slotText}`));
    b.addEventListener('click', () => { this.selected = r.uid; this.render(); });
    return b;
  }

  private renderDetail(): HTMLElement {
    const box = h('div', 'dcp-detail');
    const pet = this.selected ? this.state.persistent.pets.find((x) => x.uid === this.selected) : undefined;
    if (!pet) {
      box.append(h('p', 'dc-sub', 'Chọn một pet ở sổ bên trái.'));
      return box;
    }
    const r = rowOf(this.state, pet);
    const p = this.state.persistent;
    box.append(h('h2', 'dcp-name', `${r.name}${r.isLoan ? ' (Mượn)' : ''}`));
    const facts = h('ul', 'dcp-facts');
    for (const t of [`Lv. ${r.level}`, `HP ${r.hp} / ${r.maxHp}`, `Kỹ năng: ${r.skillText}`, r.bondText, r.slotText, r.followerText]) {
      facts.append(h('li', '', t));
    }
    box.append(facts);

    box.append(h('h3', '', 'Đội hình'));
    const slotBtns = h('div', 'dcp-btnrow');
    const cur = r.slot;
    if (cur !== 0) slotBtns.append(this.act('Ra sân đầu tiên', 'primary', () => this.setParty(sendFirst(p.party, r.uid))));
    ([0, 1, 2] as const).forEach((i) => {
      if (i === cur || (i === 0 && cur !== 0)) return; // ô trái đã có nút "Ra sân đầu tiên"
      slotBtns.append(this.act(`Vào ô ${SLOT_LABELS[i]}`, '', () => this.setParty(placeInSlot(p.party, r.uid, i))));
    });
    if (cur !== null) slotBtns.append(this.act('Gỡ khỏi ô', '', () => this.setParty(removeFromSlots(p.party, r.uid))));
    box.append(slotBtns);

    if (!r.isLoan) {
      box.append(h('h3', '', 'Đi theo'));
      const row = h('div', 'dcp-btnrow');
      row.append(r.followerVisible
        ? this.act('Thu về', '', () => this.send({ kind: 'ToggleFollower' }))
        : this.isSelectedFollower(r.uid)
          ? this.act('Gọi ra', '', () => this.send({ kind: 'ToggleFollower' }))
          : this.act('Cho đi theo', '', () => this.send({ kind: 'SetFollower', uid: r.uid })));
      if (this.isSelectedFollower(r.uid)) row.append(this.act('Bỏ đi theo', '', () => this.send({ kind: 'SetFollower', uid: null })));
      box.append(row);
    } else {
      box.append(h('p', 'dcp-note', 'Pet mượn của Diệp: không đi theo, không chăm sóc, trả khi kết thúc chuyến.'));
    }

    if (this.deps.mode === 'cham') box.append(this.renderCare(r));
    return box;
  }

  private isSelectedFollower(uid: string): boolean {
    return this.state.persistent.followerUid === uid;
  }

  private renderCare(r: PetRow): HTMLElement {
    const sec = h('div', 'dcp-care');
    sec.append(h('h3', '', 'Chăm sóc'));
    const feed = feedView(this.state, r.uid);
    if (feed) {
      sec.append(h('p', 'dcp-cost', `Cho ăn: ${feed.cost.amount} ${feed.cost.itemName} (có ${feed.cost.have}) · Thân thiết 0 → 1`));
      sec.append(this.act('Cho ăn', 'primary', () => this.send({ kind: 'FeedPet', uid: r.uid }), feed.reason));
    }
    const up = upgradeView(this.state, r.uid);
    if (up) {
      sec.append(h('p', 'dcp-cost', `Nâng cấp: ${up.costText}`));
      sec.append(h('p', 'dcp-preview', up.hpText));
      if (up.skillText) sec.append(h('p', 'dcp-preview', up.skillText));
      sec.append(this.act('Nâng cấp', 'primary', () => this.send({ kind: 'UpgradePet', uid: r.uid }), up.reason));
    }
    return sec;
  }

  private render(): void {
    const inv = this.state.persistent.inventory;
    const panel = h('div', 'dcp-panel');
    const head = h('div', 'dcp-head');
    head.append(h('h1', '', this.deps.mode === 'cham' ? 'Bàn chăm pet' : 'Đội'));
    head.append(h('span', 'dcp-inv', `Khẩu phần × ${inv['khau-phan'] ?? 0} · Hạt Mưa × ${inv['hat-mua'] ?? 0}`));
    if (this.deps.mode === 'cham') {
      head.append(this.act('Hồi phục đội', '', () => this.send({ kind: 'HealParty' })));
    }
    panel.append(head);

    const slots = h('div', 'dcp-slots');
    slotRows(this.state).forEach((row, i) => slots.append(this.slotCard(i, row)));
    panel.append(slots);

    const body = h('div', 'dcp-body');
    const roster = buildRoster(this.state);
    const list = h('div', 'dcp-list');
    list.append(h('h2', '', 'Pet của bạn'));
    if (roster.owned.length === 0) list.append(h('p', 'dc-sub', 'Chưa có pet nào của bạn.'));
    roster.owned.forEach((r) => list.append(this.rosterRow(r)));
    if (roster.loans.length > 0) {
      list.append(h('h2', '', 'Pet mượn'));
      roster.loans.forEach((r) => list.append(this.rosterRow(r)));
    }
    body.append(list, this.renderDetail());
    panel.append(body);

    const foot = h('div', 'dcp-foot');
    foot.append(h('p', 'dcp-msg', this.message));
    foot.append(button('Đóng (Esc)', 'dc-btn', () => this.close()));
    panel.append(foot);
    this.el.replaceChildren(panel);
  }
}
