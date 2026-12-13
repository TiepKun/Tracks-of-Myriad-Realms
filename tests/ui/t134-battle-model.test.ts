import { describe, expect, it } from 'vitest';
import { createBattle, GAME_DATA, resolveRound } from '../../src/core/combat';
import type { BattleEvent, BattleState } from '../../src/core/combat';
import { AssetCache } from '../../src/render/AssetCache';
import { BattleStage, HIT_SEC } from '../../src/render/BattleStage';
import {
  buildPlan, describeEvent, effectLabels, enemyName, foldEvents, intentBanner, leadEnemy, leadEnemySlot, stageView,
} from '../../src/ui/battle-model';

// T-134. Tầng UI chỉ cần đọc được state nhiều địch mà không vỡ; giao diện chọn ô địch, sân ba địch là T-138.
const pet = (uid: string, speciesId: string) => ({ uid, speciesId, level: 1, hp: GAME_DATA.species[speciesId]!.hpByLevel[0]! });
const made = (id: string, party: Parameters<typeof createBattle>[1]): BattleState => {
  const r = createBattle(GAME_DATA.encounters[id]!, party, GAME_DATA);
  if (!r.ok) throw new Error(r.reason);
  return r.battle;
};
const withHp = (b: BattleState, slot: 0 | 1 | 2, hp: number): BattleState => {
  const enemies = [...b.enemies] as BattleState['enemies'];
  enemies[slot] = { ...enemies[slot]!, hp };
  return { ...b, enemies };
};

describe('T-134 màn trận đọc state nhiều địch', () => {
  const three = () => made('hang-hanh-lang', [pet('a', 'nam-o'), pet('b', 'bo-den'), pet('c', 'oc-bac-thang')]);

  it('địch hiển thị là địch sống trái nhất; trận một địch là ô giữa', () => {
    expect(leadEnemySlot(three())).toBe(0);
    expect(leadEnemySlot(withHp(three(), 0, 0))).toBe(1);
    expect(leadEnemySlot(withHp(withHp(withHp(three(), 0, 0), 1, 0), 2, 0))).toBe(0); // hết địch sống: ô có địch trái nhất
    expect(leadEnemySlot(made('gap-nam-o', [pet('a', 'nam-o'), null, null]))).toBe(1);
    expect(leadEnemy(three()).speciesId).toBe('bo-den');
    expect(enemyName(three())).toBe('Bọ Đèn');
    expect(enemyName(three(), 1)).toBe('Nấm Ô');
  });
  it('biểu ngữ, nhãn hiệu ứng và stageView không ném lỗi, lấy địch hiển thị', () => {
    const b = three();
    expect(intentBanner(b)).toEqual({ text: 'Tia Gai · 10 sát thương → ô Trái', targetSlot: 0 });
    expect(effectLabels(b)).toEqual([]);
    expect(stageView(b, 'a', false)).toMatchObject({ enemy: { speciesId: 'bo-den', down: false, slot: 0 }, targetSlot: 0 });
  });
  it('buildPlan tự nhắm địch hiển thị khi có từ hai địch sống và lệnh chưa có ô địch', () => {
    const b = three();
    const r = buildPlan(b, { a: { kind: 'danh-thuong' }, b: { kind: 'danh-thuong', targetEnemySlot: 2 }, c: { kind: 'phong-thu' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.plan.commands).toEqual({
      a: { kind: 'danh-thuong', targetEnemySlot: 0 }, b: { kind: 'danh-thuong', targetEnemySlot: 2 }, c: { kind: 'phong-thu' },
    });
    const res = resolveRound(b, r.plan, GAME_DATA);
    expect(res.ok).toBe(true); // chạy được qua bộ giải quyết dù UI chưa có bước chọn ô địch
  });
  it('trận một địch: buildPlan không thêm ô địch', () => {
    const b = made('gap-nam-o', [pet('a', 'nam-o'), null, null]);
    const r = buildPlan(b, { a: { kind: 'danh-thuong' } });
    expect(r.ok && r.plan.commands).toEqual({ a: { kind: 'danh-thuong' } });
  });
  it('mô tả sự kiện M6 bằng tiếng Việt và gọi tên địch theo ô', () => {
    const b = three();
    const d = (e: BattleEvent): string | null => describeEvent(b, e);
    expect(d({ kind: 'pet-danh', uid: 'a', slot: 0, enemySlot: 1, via: 'danh-thuong', damage: 9, enemyHp: 20, focus: 1, elementCounter: true }))
      .toBe('Nấm Ô đánh thường, gây 9 sát thương (khắc hệ!) (Nấm Ô còn 20 HP).');
    expect(d({ kind: 'dich-guc', enemySlot: 2 })).toBe('Bọ Đèn gục.');
    expect(d({ kind: 'doi-muc-tieu', uid: 'a', slot: 0, fromEnemySlot: 1, toEnemySlot: 0 })).toContain('đổi sang đánh Bọ Đèn');
    for (const e of [
      { kind: 'mat-giap', enemySlot: 1, armor: 1 }, { kind: 'vo-giap', enemySlot: 1 }, { kind: 'doi-giai-doan', enemySlot: 1, phase: 2, armor: 2 },
      { kind: 'dich-choang', enemySlot: 1 }, { kind: 'o-gai-dat', enemySlot: 1, slot: 0, rounds: 2 },
      { kind: 'o-gai-dam', uid: 'a', slot: 0, damage: 3, hp: 27 }, { kind: 'o-gai-het', slot: 0 },
    ] as BattleEvent[]) expect(d(e)).toEqual(expect.any(String));
  });
  it('foldEvents áp HP đúng ô địch và HP pet bị gai đâm', () => {
    const b = three();
    const f = foldEvents(b, [
      { kind: 'pet-danh', uid: 'a', slot: 0, enemySlot: 2, via: 'danh-thuong', damage: 6, enemyHp: 32, focus: 1 },
      { kind: 'dich-guc', enemySlot: 0 },
      { kind: 'o-gai-dam', uid: 'b', slot: 1, damage: 3, hp: 29 },
    ]);
    expect(f.enemies.map((e) => e?.hp)).toEqual([0, 36, 32]);
    expect(f.fighters['b']!.hp).toBe(29);
    expect(f.fighters['a']!.focus).toBe(1);
    expect(b.enemies[0]!.hp).toBe(38); // không đổi bản gốc
  });
});

describe('T-134 BattleStage khi trận nhiều địch', () => {
  const hit = (enemySlot: 0 | 1 | 2): BattleEvent[] => [
    { kind: 'pet-danh', uid: 'a', slot: 0, enemySlot, via: 'danh-thuong', damage: 5, enemyHp: 20, focus: 1 },
  ];
  const flashAtHit = (enemySlot: 0 | 1 | 2): number => {
    const b = made('hang-cua-re', [pet('a', 'cu-la-ban'), null, null]);
    const st = new BattleStage(new AssetCache(), { x: 18, z: 9 }, Math.PI / 4);
    const view = stageView(b, 'a', false);
    expect(view.enemy.slot).toBe(0); // địch hiển thị là địch ô trái
    st.setView(view);
    st.play(hit(enemySlot));
    for (let t = 0; t < HIT_SEC + 0.03; t += 0.01) st.update(0.01);
    const n = st.info().flashing;
    st.dispose();
    return n;
  };
  it('chỉ diễn cú trúng lên địch đang dựng: đánh địch ô khác thì địch hiển thị không nháy', () => {
    expect(flashAtHit(0)).toBe(1);
    expect(flashAtHit(2)).toBe(0);
  });
});
