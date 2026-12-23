import { describe, expect, it } from 'vitest';
import { DUNGEON_HANG_RE_GAI, ROOM_HRG_LONG_RE } from '../../src/core/data/dungeons';
import { NHAN_RESCUE_LINES, NHAN_RESCUE_NARRATION } from '../../src/core/data/npcs';
import { createInitialState } from '../../src/core/state/initial';
import type { GameEvent, GameState } from '../../src/core/state/types';
import { planBoot } from '../../src/game/boot';
import { storyToast } from '../../src/game/story';

// T-140: lời cứu Nhạn hiện thành toast (sau trận, hoặc khi tải bản lưu cũ được bù móc sau boss).

const rescued: GameEvent = {
  kind: 'npc-rescued', dungeonId: DUNGEON_HANG_RE_GAI, roomId: ROOM_HRG_LONG_RE, npcId: 'nhan',
  narration: NHAN_RESCUE_NARRATION, lines: [...NHAN_RESCUE_LINES],
};

function withHero(regionId: string): GameState {
  const s = createInitialState();
  return { ...s, persistent: { ...s.persistent, hero: { body: 'nam', calling: 'do-dau' }, regionId } };
}

describe('T-140 storyToast', () => {
  it('npc-rescued: lời dẫn, rồi tên người nói và lời trong ngoặc kép; thời gian theo số câu như lời NPC', () => {
    expect(storyToast(rescued)).toEqual({
      text: `${NHAN_RESCUE_NARRATION} Nhạn: “${NHAN_RESCUE_LINES.join(' ')}”`,
      ms: 4000 + 2500 * (NHAN_RESCUE_LINES.length + 1),
    });
  });
  it('sự kiện khác: không có toast cốt truyện', () => {
    expect(storyToast({ kind: 'party-healed' })).toBeNull();
  });
});

describe('T-140 planBoot với móc bù khi tải', () => {
  it('có backfill: kèm toast lời cứu, giữ toast sửa lỗi riêng', () => {
    const p = planBoot({ kind: 'da-nap', state: withHero(ROOM_HRG_LONG_RE), repaired: ['a'], backfill: [rescued] });
    expect(p).toMatchObject({ screen: 'play', toast: 'Đã sửa 1 lỗi nhỏ trong bản lưu', stories: [storyToast(rescued)] });
  });
  it('không có backfill: không có stories', () => {
    expect(planBoot({ kind: 'da-nap', state: withHero('loi-re'), repaired: [] })).not.toHaveProperty('stories');
    expect(planBoot({ kind: 'da-nap', state: withHero('loi-re'), repaired: [], backfill: [] })).not.toHaveProperty('stories');
  });
});
