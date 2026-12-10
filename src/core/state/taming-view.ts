import type { GameData } from '../data/game-data';
import { GAME_DATA } from '../data/game-data';
import type { SpeciesId } from '../ids';
import { getOwn } from '../util/record';
import type { GameState } from './types';

/** Ảnh chụp cho màn thuần hóa. Không có `correct` của hành động: UI không được biết đáp án. */
export interface TamingView {
  encounterId: string;
  speciesId: SpeciesId;
  speciesName: string;
  signal: string;
  actions: Array<{ id: string; label: string }>;
  /** Chỉ có khi Nhà Chinh Phục theo hướng `cham-thu`; còn lại null. */
  hint: string | null;
  wrongTries: number;
  /** Phản hồi của `lastActionId` nếu đó là một cách sai; null nếu chưa chọn hoặc id không hợp lệ. */
  feedback: string | null;
}

/**
 * Hàm thuần dựng dữ liệu cho màn thuần hóa; null khi không có `pendingTaming` hoặc thiếu dữ liệu.
 * Bản lưu không giữ hành động sai cuối, nên UI truyền `lastActionId` (từ sự kiện `taming-feedback`) để lấy phản hồi.
 */
export function tamingView(state: GameState, data: GameData = GAME_DATA, lastActionId?: string): TamingView | null {
  const pending = state.persistent.pendingTaming;
  if (!pending) return null;
  const species = getOwn(data.species, pending.speciesId);
  const taming = species?.tamingId === undefined ? undefined : getOwn(data.tamings, species.tamingId);
  if (!species || !taming) return null;
  const last = lastActionId === undefined ? undefined : taming.actions.find((a) => a.id === lastActionId && !a.correct);
  return {
    encounterId: pending.encounterId,
    speciesId: pending.speciesId,
    speciesName: species.name,
    signal: taming.signal,
    actions: taming.actions.map((a) => ({ id: a.id, label: a.label })),
    hint: state.persistent.hero?.calling === 'cham-thu' ? taming.callingHint : null,
    wrongTries: pending.wrongTries,
    feedback: last?.feedback ?? null,
  };
}
