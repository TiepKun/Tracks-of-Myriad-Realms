import type { GameState } from '../state/types';
import { createInitialState } from '../state/initial';
import { migrate } from './migrate';
import { fromSave } from './serialize';
import { BACKUP_KEY, SAVE_KEY, type SaveStore } from './types';
import { validateSave, type ValidateContext } from './validate';

export type LoadResult =
  | { kind: 'moi' }
  | { kind: 'da-nap'; state: GameState; repaired: string[] }
  | { kind: 'loi'; reason: string; canStartNew: boolean };

/**
 * Nạp bản lưu. Không bao giờ ghi vào khóa chính. Khi phải bỏ hoặc sửa gì (hay bản lưu hỏng),
 * chép chuỗi thô gốc sang `dcvg.save.bak` TRƯỚC khi trả về. Chép thất bại thì không đi tiếp
 * (canStartNew = false) để không mất dữ liệu gốc ở lần ghi kế tiếp.
 */
export function loadGame(store: SaveStore, ctx: ValidateContext = {}): LoadResult {
  let rawText: string | null;
  try {
    rawText = store.read(SAVE_KEY);
  } catch (e) {
    return { kind: 'loi', canStartNew: false, reason: `Không đọc được bộ nhớ lưu: ${errText(e)}` };
  }
  if (rawText === null) return { kind: 'moi' };

  const backup = (): string | null => {
    const w = store.write(BACKUP_KEY, rawText);
    return w.ok ? null : w.reason;
  };
  const corrupt = (why: string): LoadResult => {
    const bad = backup();
    return {
      kind: 'loi',
      canStartNew: bad === null,
      reason: bad === null ? why : `${why} Không chép được bản dự phòng: ${bad}`,
    };
  };

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return corrupt('Bản lưu bị hỏng (không đọc được JSON). Bản gốc được chép sang bản dự phòng.');
  }

  const m = migrate(parsed);
  if (!m.ok) {
    if (m.kind === 'phien-ban-moi') return { kind: 'loi', reason: m.reason, canStartNew: false };
    return corrupt(`${m.reason} Bản gốc được chép sang bản dự phòng.`);
  }

  const { save, repaired } = validateSave(m.save, ctx);
  if (repaired.length > 0) {
    const bad = backup();
    if (bad !== null) {
      return { kind: 'loi', canStartNew: false, reason: `Bản lưu cần sửa nhưng không chép được bản dự phòng: ${bad}` };
    }
  }
  return { kind: 'da-nap', state: { persistent: fromSave(save), session: createInitialState().session }, repaired };
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
