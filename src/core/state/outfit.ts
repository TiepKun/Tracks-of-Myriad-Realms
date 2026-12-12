import { DEFAULT_OUTFIT, OUTFITS, isOutfitId, isOutfitUnlocked, outfitDef } from '../data/outfits';
import type { OutfitId } from '../data/outfits';
import { busyReason } from './encounter';
import type { CommandResult, GameState, Hero, PersistentState, SetOutfitCommand } from './types';

// T-125. Trang phục: bộ đang mặc nằm ở `hero.outfit`; mở khóa suy từ cờ (xem `core/data/outfits.ts`), không lưu danh sách.
// Đổi bộ chỉ là hình dáng: không đổi chỉ số, trận hay dấu vết.

/** Bộ đang mặc (bản lưu cũ chưa có trường: bộ khởi đầu). */
export const heroOutfit = (hero: Hero | null): OutfitId => hero?.outfit ?? DEFAULT_OUTFIT;

export interface OutfitRow {
  id: OutfitId;
  name: string;
  desc: string;
  unlocked: boolean;
  worn: boolean;
  /** Lý do khóa (tiếng Việt), rỗng khi đã mở. */
  lockedText: string;
}

/** Danh sách cho Tủ đồ: luôn đủ mọi bộ, theo thứ tự dữ liệu. */
export function outfitRows(p: PersistentState): OutfitRow[] {
  const worn = heroOutfit(p.hero);
  return OUTFITS.map((o) => {
    const unlocked = isOutfitUnlocked(o.id, p.flags);
    return { id: o.id, name: o.name, desc: o.desc, unlocked, worn: o.id === worn, lockedText: unlocked ? '' : o.lockedText };
  });
}

export function setOutfit(state: GameState, cmd: SetOutfitCommand): CommandResult {
  const p = state.persistent;
  if (!p.hero) return { ok: false, reason: 'Hãy chọn Nhà Chinh Phục trước.' };
  const busy = busyReason(state);
  if (busy) return { ok: false, reason: busy };
  if (!isOutfitId(cmd.outfitId)) return { ok: false, reason: 'Bộ trang phục này không tồn tại.' };
  if (!isOutfitUnlocked(cmd.outfitId, p.flags)) {
    const def = outfitDef(cmd.outfitId);
    return { ok: false, reason: `${def.name} chưa mở. ${def.lockedText}.` };
  }
  if (heroOutfit(p.hero) === cmd.outfitId) return { ok: true, persist: false, state, events: [] }; // đang mặc: không đổi, không ghi
  return {
    ok: true,
    persist: true,
    events: [{ kind: 'outfit-set', outfitId: cmd.outfitId }],
    state: { ...state, persistent: { ...p, hero: { ...p.hero, outfit: cmd.outfitId } } },
  };
}
