import { describe, expect, it } from 'vitest';
import { GAME_DATA } from '../../src/core/data/game-data';
import { resolveTurn } from '../../src/core/duel';
import type { DuelCommand, DuelState } from '../../src/core/duel';
import { DuelPlayback, beatsOf } from '../../src/game/duel-playback';
import { begin, commands, pet, thinker } from '../duel/sim';

const TEAM = () => [pet('nam-o', 2), pet('cu-la-ban'), pet('oc-bac-thang')];
const go = (s: DuelState, command: DuelCommand) => {
  const r = resolveTurn(s, { turn: s.turn, command }, GAME_DATA);
  if (!r.ok) throw new Error(r.reason);
  return r;
};

describe('T-159 diễn lượt 1v1', () => {
  it('HP địch chỉ tụt đúng lúc trúng đòn', () => {
    const s = begin('gap-oc', TEAM());
    const r = go(s, { kind: 'danh-thuong' });
    const p = new DuelPlayback(s, 'ngoai');
    p.play(r.events, r.duel);
    p.update(0.4);
    expect(p.shown.foes[0]!.hp).toBe(s.foes[0]!.hp);
    p.update(0.3);
    expect(p.shown.foes[0]!.hp).toBe(r.duel.foes[0]!.hp);
    expect(p.floats.map((f) => f.text)).toContain('6');
    expect(p.busy).toBe(true);
    for (let i = 0; i < 100; i++) p.update(0.1);
    expect(p.busy).toBe(false);
    expect(p.shown).toEqual(r.duel);
  });

  it('đòn hạ gục: chữ nổi hiện trước, địch biến mất sau, `thang` chỉ hiện khi diễn xong', () => {
    const s = begin('gap-oc', TEAM());
    s.foes[0]!.hp = 1;
    const r = go(s, { kind: 'danh-thuong' });
    const p = new DuelPlayback(s, 'ngoai');
    p.play(r.events, null);
    p.update(0.6);
    expect(p.floats.length).toBeGreaterThan(0);
    expect(p.gone.dich).toBe(false);
    expect(p.shown.phase).toBe('lap-lenh');
    p.update(5);
    expect(p.gone.dich).toBe(true);
    expect(p.shown.phase).toBe('thang');
  });

  // Gộp sự kiện phải cho đúng trạng thái thật ở mọi lượt, cả khi tua.
  it.each(['gap-nam-o', 'gap-cu-la-ban', 'hang-cua-re', 'hang-me-re'])('%s: gộp sự kiện khớp trạng thái thật ở mọi lượt', (id) => {
    let s = begin(id, TEAM());
    for (let i = 0; i < 40 && s.phase !== 'thang' && s.phase !== 'thua'; i++) {
      const all = commands(s, GAME_DATA);
      const r = go(s, i % 3 === 0 ? all[i % all.length]! : thinker(s, GAME_DATA));
      const p = new DuelPlayback(s, 'hang');
      p.play(r.events, null); // không có trạng thái đích: chỉ dựa vào sự kiện
      p.finish();
      const pick = (d: DuelState) => ({
        active: d.active, foeIndex: d.foeIndex, spikes: d.spikes > 0, fighters: d.fighters,
        foes: d.foes.map((f) => ({ hp: f.hp, intentId: f.intentId, armor: f.armor, phase: f.phase })),
      });
      expect(pick(p.shown)).toEqual(pick(r.duel));
      expect(beatsOf(r.events).every((b) => b.hit <= b.dur)).toBe(true);
      s = r.duel;
    }
  });
});
