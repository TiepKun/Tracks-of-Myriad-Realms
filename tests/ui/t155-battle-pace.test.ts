import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createBattle, GAME_DATA, resolveRound } from '../../src/core/combat';
import type { BattleEvent, BattleState } from '../../src/core/combat';
import { canSubmit, describeEvents, foldEvents, pacedStageView, stageView, submitIntent, submitLabel } from '../../src/ui/battle-model';
import { CALLOUT_MS, CALLOUT_READ_MS, CalloutQueue, calloutStyle, markShown, paceCallouts, pacedBattle, paceLines, startPace, unshown } from '../../src/ui/battle-pace';

// T-155. HUD trận theo nhịp sân: gấp sự kiện tới mốc sân đã diễn, và hàng chữ nổi giữ đủ lâu để đọc.
const pet = (uid: string, speciesId: string, level = 1) => ({ uid, speciesId, level, hp: GAME_DATA.species[speciesId]!.hpByLevel[level - 1]! });
const made = (id: string, party: Parameters<typeof createBattle>[1]): BattleState => {
  const r = createBattle(GAME_DATA.encounters[id]!, party, GAME_DATA);
  if (!r.ok) throw new Error(r.reason);
  return r.battle;
};
/** Vòng 1 trận boss: Nấm Ô đánh (khắc hệ, mất giáp), hai pet kia phòng thủ. */
const bossRound = (): { before: BattleState; after: BattleState; events: BattleEvent[] } => {
  const before = made('hang-me-re', [pet('a', 'nam-o'), pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]);
  const r = resolveRound(before, { round: 1, commands: { a: { kind: 'danh-thuong' }, b: { kind: 'phong-thu' }, c: { kind: 'phong-thu' } } }, GAME_DATA);
  if (!r.ok) throw new Error(r.reason);
  return { before, after: r.battle, events: r.events };
};

describe('T-155 gấp sự kiện theo mốc sân', () => {
  it('chưa có mốc nào: HUD giữ nguyên trạng thái trước vòng (HP, giáp)', () => {
    const { before, events } = bossRound();
    const p = startPace(before, events);
    const shown = pacedBattle(p);
    expect(shown.enemies[1]!.hp).toBe(before.enemies[1]!.hp);
    expect(shown.enemies[1]!.armor).toBe(before.enemies[1]!.armor);
    expect(unshown(p)).toEqual(events.map((_, i) => i));
  });

  it('đòn trúng thì HP địch giảm; giáp chỉ mất khi tới mốc mat-giap', () => {
    const { before, events } = bossRound();
    const hit = events.findIndex((e) => e.kind === 'pet-danh');
    const armor = events.findIndex((e) => e.kind === 'mat-giap');
    expect(hit).toBeGreaterThanOrEqual(0);
    expect(armor).toBeGreaterThan(hit);
    const a = markShown(startPace(before, events), [hit]);
    expect(a.fresh).toEqual([hit]);
    const hp = (events[hit] as Extract<BattleEvent, { kind: 'pet-danh' }>).enemyHp;
    expect(pacedBattle(a.pace).enemies[1]!.hp).toBe(hp);
    expect(pacedBattle(a.pace).enemies[1]!.armor).toBe(before.enemies[1]!.armor);
    const b = markShown(a.pace, [armor]);
    expect(pacedBattle(b.pace).enemies[1]!.armor).toBe((events[armor] as Extract<BattleEvent, { kind: 'mat-giap' }>).armor);
  });

  it('mốc lặp, sai chỉ số hoặc đã hiện thì bỏ qua; chỉ số mới trả tăng dần', () => {
    const { before, events } = bossRound();
    const n = events.length;
    const a = markShown(startPace(before, events), [2, 0, 2, -1, n, 1.5]);
    expect(a.fresh).toEqual([0, 2]);
    const b = markShown(a.pace, [0, 1, 2]);
    expect(b.fresh).toEqual([1]);
    expect(markShown(b.pace, [1]).fresh).toEqual([]);
  });

  it('gấp tập con theo thứ tự chỉ số: ô trúng sau trong đòn diện rộng không phải chờ pet gục xen giữa', () => {
    const before = made('hang-hanh-lang', [pet('a', 'nam-o'), pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]);
    const ev: BattleEvent[] = [
      { kind: 'dich-danh', enemySlot: 1, intentId: 'bao-tu-gai', uid: 'a', slot: 0, damage: 99, hp: 0, reductionPct: 0 } as unknown as BattleEvent,
      { kind: 'pet-guc', uid: 'a', slot: 0 },
      { kind: 'dich-danh', enemySlot: 1, intentId: 'bao-tu-gai', uid: 'b', slot: 1, damage: 3, hp: 20, reductionPct: 0 } as unknown as BattleEvent,
    ];
    const p = markShown(startPace(before, ev), [0, 2]).pace;
    expect(pacedBattle(p).fighters.a!.hp).toBe(0);
    expect(pacedBattle(p).fighters.b!.hp).toBe(20);
    expect(unshown(p)).toEqual([1]);
  });

  it('đủ mốc: HUD khớp gấp cả vòng; nhật ký và chữ nổi theo từng mốc khớp bản cũ khi gộp lại', () => {
    const { before, events } = bossRound();
    const all = events.map((_, i) => i);
    const p = markShown(startPace(before, events), all).pace;
    expect(pacedBattle(p)).toEqual(foldEvents(before, events));
    // Nối nhật ký theo từng mốc ra đúng các câu của cả vòng.
    const lines = all.flatMap((i) => paceLines(p, [i]));
    expect(lines).toEqual(describeEvents(before, events));
    const hit = events.findIndex((e) => e.kind === 'pet-danh');
    expect(paceCallouts(p, [hit])).toEqual([{ enemySlot: 1, text: 'Khắc hệ!' }]);
    expect(paceCallouts(p, [events.findIndex((e) => e.kind === 'mat-giap')])).toEqual([]);
  });
});

describe('T-155 hàng chữ nổi', () => {
  it('mỗi lần hiện là một mục mới (id mới) để hoạt ảnh chạy lại, kể cả cùng chữ', () => {
    const q = new CalloutQueue();
    const a = q.push(1, 'Khắc hệ!', 0);
    const b = q.push(1, 'Khắc hệ!', 300);
    expect(b.id).not.toBe(a.id);
    // Cùng chữ cùng ô: mục mới thay mục cũ (chữ vẫn liền mạch), không nhân đôi.
    expect(q.live(300).map((c) => c.id)).toEqual([b.id]);
    expect(b.until).toBe(300 + CALLOUT_MS);
  });

  it('chữ khác đến sau (chốt vòng kế ngay) không đè mất chữ trước: chữ trước giữ đủ thời gian của nó', () => {
    const q = new CalloutQueue();
    const a = q.push(1, 'Khắc hệ!', 0);
    q.push(1, 'Vỡ giáp!', 200);
    q.push(1, 'Giai đoạn 2!', 400);
    expect(q.live(CALLOUT_MS - 1).map((c) => c.text)).toEqual(['Khắc hệ!', 'Vỡ giáp!', 'Giai đoạn 2!']);
    expect(q.live(CALLOUT_MS).map((c) => c.id)).not.toContain(a.id);
    expect(q.live(400 + CALLOUT_MS)).toEqual([]);
  });

  it('ô địch khác độc lập; nextExpiry là hạn sớm nhất còn sống', () => {
    const q = new CalloutQueue();
    q.push(0, 'Khắc hệ!', 100);
    q.push(2, 'Khắc hệ!', 500);
    expect(q.live(600).map((c) => c.slot)).toEqual([0, 2]);
    expect(q.nextExpiry()).toBe(100 + CALLOUT_MS);
    q.live(100 + CALLOUT_MS);
    expect(q.nextExpiry()).toBe(500 + CALLOUT_MS);
    q.clear();
    expect(q.nextExpiry()).toBeNull();
  });

  it('khoảng rõ nét của một chữ nổi ít nhất 1,2 giây, đo theo hoạt ảnh thật trong battle.css', () => {
    // Review T-155 vòng 1: thời lượng hoạt ảnh lấy từ CALLOUT_MS (biến CSS gắn lúc tạo phần tử), mốc rõ nét đọc từ @keyframes.
    const css = readFileSync(new URL('../../src/ui/battle.css', import.meta.url), 'utf8');
    const rule = /\.dcb-foe-callout\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/animation:\s*dcb-callout\s+var\(--dcb-callout-ms\)/);
    expect(calloutStyle()).toEqual({ '--dcb-callout-ms': `${CALLOUT_MS}ms` });
    const frames = /@keyframes dcb-callout\s*\{([\s\S]*?)\}\s*\n/.exec(css)?.[1] ?? '';
    const stops = [...frames.matchAll(/(\d+)%\s*\{([^}]*)\}/g)].map((m) => ({ at: Number(m[1]) / 100, op: /opacity:\s*([\d.]+)/.exec(m[2]!)?.[1] }));
    const full = stops.filter((x) => x.op !== undefined && Number(x.op) >= 1).map((x) => x.at);
    expect(full.length).toBeGreaterThanOrEqual(2);
    const readMs = Math.round(CALLOUT_MS * (Math.max(...full) - Math.min(...full)));
    expect(readMs).toBe(CALLOUT_READ_MS);
    expect(CALLOUT_READ_MS).toBeGreaterThanOrEqual(1200);
    expect(CALLOUT_READ_MS).toBeLessThan(CALLOUT_MS);
  });
});

describe('T-155 review vòng 1: chỉ chốt khi HUD đã về trạng thái thật', () => {
  it('HUD còn theo nhịp sân (ý định vòng sau chưa hiện): Enter chỉ tua, không chốt, kể cả đủ lệnh hay sân vừa rảnh', () => {
    for (const busy of [true, false]) {
      for (const ready of [true, false]) expect(submitIntent(busy, ready, true)).toEqual({ fastForward: true, submit: false });
    }
    // HUD đã thật (ảnh tĩnh, sân còn khung cuối): giữ T-132.
    expect(submitIntent(true, true, false)).toEqual({ fastForward: true, submit: true });
    expect(submitIntent(false, false, false)).toEqual({ fastForward: false, submit: true });
  });
  it('nút Chốt khóa khi HUD còn theo nhịp sân; nhãn chỉ báo tua', () => {
    expect(canSubmit(false, false, true, true)).toBe(false);
    expect(canSubmit(false, false, true, false)).toBe(true);
    expect(canSubmit(true, false, true, false)).toBe(false);
    expect(canSubmit(false, true, true, false)).toBe(false);
    expect(canSubmit(false, false, false, false)).toBe(false);
    expect(submitLabel(false, true, true, true)).toBe('Đang diễn… (Enter: tua)');
    expect(submitLabel(false, false, true, true)).toBe('Đang diễn… (Enter: tua)');
    expect(submitLabel(true, true, true, true)).toBe('Đang xử lý...');
    expect(submitLabel(false, false, true, false)).toBe('Chốt vòng (Enter)');
  });
});

describe('T-155 pacedStageView', () => {
  /** `real`: sau vòng (giáp còn 1, pet a gục, ý định mới nhắm ô Phải). `shown`: HUD đang hiện (giáp 2, gai ô Trái, ý định cũ nhắm ô Trái). */
  const pair = (): { real: BattleState; shown: BattleState } => {
    const b = made('hang-me-re', [pet('a', 'nam-o'), pet('b', 'cu-la-ban'), pet('c', 'oc-bac-thang')]);
    const boss = b.enemies[1]!;
    const real: BattleState = {
      ...b,
      fighters: { ...b.fighters, a: { ...b.fighters.a!, hp: 0 } },
      enemies: [null, { ...boss, armor: 1, intent: { intentId: 'gai-tran', targetSlot: 2, targetSlots: [2] } as never }, null],
      spikes: { 0: 0, 1: 0, 2: 1 },
    };
    const shown: BattleState = {
      ...b,
      enemies: [null, { ...boss, armor: 2, intent: { intentId: 'gai-tran', targetSlot: 0, targetSlots: [0] } as never }, null],
      spikes: { 0: 2, 1: 0, 2: 0 },
    };
    return { real, shown };
  };

  it('giáp, Ô Gai và dấu nhắm theo HUD đang hiện; pet, gục và ô đang chọn lệnh theo trạng thái thật', () => {
    const { real, shown } = pair();
    const v = pacedStageView(real, shown, 'b', false, false, 1);
    expect(v.enemies[1]).toMatchObject({ armor: 2, down: false, variant: 'boss' });
    expect(v.spikes).toEqual([2, 0, 0]);
    expect(v.targetSlots).toEqual([0]);
    expect(v.targetSlot).toBe(0);
    expect(v.slots[0]).toMatchObject({ uid: 'a', down: true });
    expect(v.activeSlot).toBe(1);
    expect(v.pickSlot).toBe(1);
    // HUD đã về trạng thái thật: trùng stageView.
    expect(pacedStageView(real, real, 'b', false, false, 1)).toEqual(stageView(real, 'b', false, 1));
  });

  it('trận đã kết thúc: hết ô đang chọn; sân diễn xong vòng cuối (over) thì hết dấu nhắm', () => {
    const { real, shown } = pair();
    const playing = pacedStageView(real, shown, 'b', true, false, 1);
    expect(playing.activeSlot).toBeNull();
    expect(playing.pickSlot).toBeNull();
    expect(playing.targetSlots).toEqual([0]); // vòng cuối còn diễn: dấu nhắm của đòn đang diễn vẫn hiện
    const over = pacedStageView(real, shown, 'b', true, true, 1);
    expect(over.targetSlots).toEqual([]);
    expect(over.targetSlot).toBeNull();
  });
});
