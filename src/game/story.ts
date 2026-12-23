import { NPCS } from '../core/data/npcs';
import type { GameEvent } from '../core/state/types';
import { getOwn } from '../core/util/record';

/** Một toast cốt truyện: chữ và thời gian hiện (ms). */
export interface StoryToast {
  text: string;
  ms: number;
}

/**
 * Toast cho sự kiện cốt truyện (T-140), hoặc null nếu sự kiện không có lời. Hàm thuần: main hiện sau khi màn kết quả
 * trận đóng, hoặc lúc nạp bản lưu được bù móc sau boss. Thời gian theo số câu, như lời NPC (4 s + 2,5 s mỗi câu).
 */
export function storyToast(e: GameEvent): StoryToast | null {
  if (e.kind !== 'npc-rescued') return null;
  const name = getOwn(NPCS, e.npcId)?.name ?? e.npcId;
  return {
    text: `${e.narration} ${name}: “${e.lines.join(' ')}”`,
    ms: 4000 + 2500 * (e.lines.length + 1),
  };
}

/** Các toast cốt truyện của một loạt sự kiện, theo thứ tự. */
export function storyToasts(events: readonly GameEvent[]): StoryToast[] {
  return events.flatMap((e) => {
    const t = storyToast(e);
    return t ? [t] : [];
  });
}
