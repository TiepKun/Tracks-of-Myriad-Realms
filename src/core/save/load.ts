import { DUNGEONS } from '../data/dungeons';
import { speciesHpTable } from '../data/species';
import { HUNTS } from '../data/traces';
import { backfillBossHooks } from '../state/dungeon';
import type { GameEvent, GameState } from '../state/types';
import { createInitialState } from '../state/initial';
import { migrate } from './migrate';
import { fromSave } from './serialize';
import { BACKUP2_KEY, BACKUP_KEY, LATEST_VERSION, SAVE_KEY, type SaveStore } from './types';
import { validateSave, type ValidateContext } from './validate';

export type LoadResult =
  | { kind: 'moi' }
  | {
      kind: 'da-nap'; state: GameState; repaired: string[];
      /**
       * T-140. Sự kiện của móc sau boss chạy bù (bản lưu đã thắng boss ở bản build chưa có móc, ví dụ thiếu cờ cứu Nhạn):
       * `state` đã có hiệu lực của móc; tầng game hiện lời (một lần cho tới khi bản lưu được ghi lại). Không tính là sửa
       * lỗi (`repaired`), không chép `.bak`: chỉ thêm cờ, không bỏ dữ liệu nào.
       */
      backfill?: GameEvent[];
    }
  | { kind: 'loi'; reason: string; canStartNew: boolean };

/**
 * Ngữ cảnh mặc định: bảng loài thật, để chỗ gọi không phải truyền. Tạo khi cần (không giữ ở mức module)
 * để không phụ thuộc thứ tự nạp module.
 */
export function defaultValidateContext(): ValidateContext {
  return { species: speciesHpTable(), hunts: HUNTS, dungeons: DUNGEONS };
}

/**
 * Chép `rawText` sang bản dự phòng, xoay vòng hai bản: `.bak` chưa có hoặc trùng nội dung thì giữ/ghi `.bak`;
 * khác nội dung thì chép `.bak` cũ sang `.bak.2` (đè) rồi mới ghi `.bak` mới. Trả null nếu xong, ngược lại lý do lỗi.
 * Thứ tự ghi (`.bak.2` trước) bảo đảm bản cũ không bao giờ mất khi bước sau lỗi.
 */
function backup(store: SaveStore, rawText: string): string | null {
  let existing: string | null;
  try {
    existing = store.read(BACKUP_KEY);
  } catch (e) {
    return `Không đọc được bản dự phòng hiện có: ${errText(e)}`;
  }
  if (existing === rawText) return null;
  if (existing !== null) {
    const w2 = store.write(BACKUP2_KEY, existing);
    if (!w2.ok) return w2.reason;
  }
  const w = store.write(BACKUP_KEY, rawText);
  return w.ok ? null : w.reason;
}

/**
 * Nạp bản lưu. Không bao giờ ghi vào khóa chính. Khi phải bỏ hoặc sửa gì, bản lưu hỏng, hay bản gốc thuộc phiên bản
 * cũ hơn `LATEST_VERSION` (di trú, T-147 G5),
 * chép chuỗi thô gốc sang `dcvg.save.bak` (xoay vòng với `.bak.2`) TRƯỚC khi trả về. Chép thất bại thì
 * không đi tiếp (canStartNew = false) để không mất dữ liệu gốc ở lần ghi kế tiếp.
 */
export function loadGame(store: SaveStore, ctx: ValidateContext = defaultValidateContext()): LoadResult {
  let rawText: string | null;
  try {
    rawText = store.read(SAVE_KEY);
  } catch (e) {
    return { kind: 'loi', canStartNew: false, reason: `Không đọc được bộ nhớ lưu: ${errText(e)}` };
  }
  if (rawText === null) return { kind: 'moi' };
  const text = rawText;

  const corrupt = (why: string): LoadResult => {
    const bad = backup(store, text);
    return {
      kind: 'loi',
      canStartNew: bad === null,
      reason: bad === null ? why : `${why} Không chép được bản dự phòng: ${bad}`,
    };
  };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return corrupt('Bản lưu bị hỏng (không đọc được JSON). Bản gốc được chép sang bản dự phòng.');
  }

  const m = migrate(parsed);
  if (!m.ok) {
    if (m.kind === 'phien-ban-moi') return { kind: 'loi', reason: m.reason, canStartNew: false };
    return corrupt(`${m.reason} Bản gốc được chép sang bản dự phòng.`);
  }

  let validated: ReturnType<typeof validateSave>;
  try {
    validated = validateSave(m.save, ctx);
  } catch {
    // Dữ liệu xấu làm validate ném lỗi: coi như bản hỏng, không để lọt ra ngoài mà không chép .bak.
    return corrupt('Bản lưu có dữ liệu không đọc được. Bản gốc được chép sang bản dự phòng.');
  }
  const { save, repaired } = validated;
  // T-147 G5: bản gốc ở phiên bản cũ hơn cũng chép `.bak` (lần ghi kế tiếp sẽ thay nó bằng phiên bản mới), nhưng không
  // tính là "đã sửa": `repaired` chỉ có những gì validate thật sự sửa.
  const upgraded = (parsed as { version: number }).version < LATEST_VERSION;
  if (repaired.length > 0 || upgraded) {
    const bad = backup(store, text);
    if (bad !== null) {
      const what = repaired.length > 0 ? 'cần sửa' : 'cần nâng phiên bản';
      return { kind: 'loi', canStartNew: false, reason: `Bản lưu ${what} nhưng không chép được bản dự phòng: ${bad}` };
    }
  }
  const caught = backfillBossHooks(fromSave(save), ctx.dungeons ?? DUNGEONS);
  return {
    kind: 'da-nap',
    state: { persistent: caught.persistent, session: createInitialState().session },
    repaired,
    ...(caught.events.length > 0 ? { backfill: caught.events } : {}),
  };
}

function errText(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
